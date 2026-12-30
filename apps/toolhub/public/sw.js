const CACHE = "toolhub-shell-v3";
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/og-cover.png",
  "/favicon-32.png",
];

const TOOLS = {
  "stock-desk": "https://stock-desk-aba4.apps.grok.bot",
  stocktime: "https://stocktime.apps.grok.bot",
  "ai-cost": "https://ai-cost-saver.apps.grok.bot",
  geocheck: "https://geocheck.apps.grok.bot",
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

function matchEmbed(pathname) {
  const match = pathname.match(/^\/embed\/(stock-desk|stocktime|ai-cost|geocheck)(\/.*)?$/);
  if (!match) return null;
  return {
    tool: match[1],
    origin: TOOLS[match[1]],
    rest: (() => {
      let rest = match[2] && match[2] !== "" ? match[2] : "/";
      const doubled = `/embed/${match[1]}`;
      if (rest === doubled || rest.startsWith(`${doubled}/`)) rest = rest.slice(doubled.length) || "/";
      return rest;
    })(),
  };
}

function rewriteText(text, tool) {
  const prefix = `/embed/${tool}`;
  return text
    .replace(/(["'`])\/_next\//g, `$1${prefix}/_next/`)
    .replace(/(["'`])\/api\//g, `$1${prefix}/api/`)
    .replace(/(["'`])\/assets\//g, `$1${prefix}/assets/`)
    .replace(/url\(\/_next\//g, `url(${prefix}/_next/`)
    .replace(/url\("\/_next\//g, `url("${prefix}/_next/`)
    .replace(/url\('\/_next\//g, `url('${prefix}/_next/`);
}

function rewriteHtml(html, tool) {
  const prefix = `/embed/${tool}`;
  let out = html
    .replace(/(href|src|action)=("|')\/(?!\/)/g, `$1=$2${prefix}/`)
    .replace(/\\"(href|src)\\":\\"\/(?!\/)/g, `\\"$1\\":\\"${prefix}/`)
    .replace(/(["'`])\/(_next|api|assets)\//g, `$1${prefix}/$2/`)
    .replace(/url\(\/(?!\/)/g, `url(${prefix}/`);

  const boot = `<script>(function(){var P=${JSON.stringify(prefix)};function fix(u){if(typeof u!=="string")return u;if(u.indexOf(P)===0)return u;if(u.charAt(0)==="/"&&u.charAt(1)!=="/")return P+u;return u;}var ofetch=window.fetch;window.fetch=function(input,init){if(typeof input==="string")input=fix(input);else if(input&&input.url){try{var url=new URL(input.url,location.href);if(url.origin===location.origin&&url.pathname.indexOf(P)!==0){input=new Request(P+url.pathname+url.search,input);}}catch(e){}}return ofetch.call(this,input,init);};var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url){arguments[1]=fix(url);return xo.apply(this,arguments);};var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if((n==="src"||n==="href")&&typeof v==="string")v=fix(v);return sa.call(this,n,v);};function hook(proto,prop){var d=Object.getOwnPropertyDescriptor(proto,prop);if(!d||!d.set)return;Object.defineProperty(proto,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){d.set.call(this,typeof v==="string"?fix(v):v);}});}hook(HTMLScriptElement.prototype,"src");hook(HTMLLinkElement.prototype,"href");var ps=history.pushState.bind(history);var rs=history.replaceState.bind(history);history.pushState=function(s,t,u){return ps(s,t,u?fix(String(u)):u);};history.replaceState=function(s,t,u){return rs(s,t,u?fix(String(u)):u);};})();</script>`;

  if (out.includes("<head>")) return out.replace("<head>", `<head>${boot}`);
  return boot + out;
}

async function proxyEmbed(request) {
  const url = new URL(request.url);
  const matched = matchEmbed(url.pathname);
  if (!matched) return null;

  const headers = new Headers();
  // Do not forward navigation Accept headers. Chrome adds
  // application/signed-exchange, and a cross-origin SW fetch of that
  // response fails even when a plain fetch succeeds.
  headers.set("accept", "*/*");
  const language = request.headers.get("accept-language");
  if (language) headers.set("accept-language", language);
  const requestType = request.headers.get("content-type");
  if (requestType) headers.set("content-type", requestType);

  const init = {
    method: request.method,
    headers,
    redirect: "follow",
    credentials: "omit",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }

  const upstream = await fetch(matched.origin + matched.rest + url.search, init);
  const contentType = upstream.headers.get("content-type") || "application/octet-stream";
  const outHeaders = {
    "content-type": contentType,
    "cache-control": "no-store",
  };

  if (contentType.includes("text/html")) {
    const html = rewriteHtml(await upstream.text(), matched.tool);
    outHeaders["content-type"] = "text/html; charset=utf-8";
    return new Response(html, { status: upstream.status, headers: outHeaders });
  }

  if (/javascript|css|json|text\/|xml|svg/.test(contentType)) {
    const text = rewriteText(await upstream.text(), matched.tool);
    return new Response(text, { status: upstream.status, headers: outHeaders });
  }

  return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers: outHeaders });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Embed routes are served by the production Next.js handler.
  // Do not intercept them here: a failed worker proxy would hide a working route.
  if (url.pathname.startsWith("/embed/")) return;

  if (request.method !== "GET") return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (url.pathname === "/" || SHELL.includes(url.pathname) || url.pathname.startsWith("/assets/"))) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("/"))),
  );
});
