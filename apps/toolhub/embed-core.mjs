const TOOLS = {
  "stock-desk": "https://stock-desk-aba4.apps.grok.bot",
  stocktime: "https://stocktime.apps.grok.bot",
  "ai-cost": "https://ai-cost-saver.apps.grok.bot",
  geocheck: "https://geocheck.apps.grok.bot",
};

const EMBED_RE = /^\/embed\/(stock-desk|stocktime|ai-cost|geocheck)(\/.*)?$/;

export function matchEmbed(pathname) {
  const match = pathname.match(EMBED_RE);
  if (!match) return null;
  let rest = match[2] && match[2] !== "" ? match[2] : "/";
  const doubled = `/embed/${match[1]}`;
  if (rest === doubled || rest.startsWith(`${doubled}/`)) rest = rest.slice(doubled.length) || "/";
  return { tool: match[1], origin: TOOLS[match[1]], rest };
}

export function rewriteText(text, tool) {
  const prefix = `/embed/${tool}`;
  return text
    .replace(/(["'`])\/_next\//g, `$1${prefix}/_next/`)
    .replace(/(["'`])\/api\//g, `$1${prefix}/api/`)
    .replace(/(["'`])\/assets\//g, `$1${prefix}/assets/`)
    .replace(/url\(\/_next\//g, `url(${prefix}/_next/`)
    .replace(/url\("\/_next\//g, `url("${prefix}/_next/`)
    .replace(/url\('\/_next\//g, `url('${prefix}/_next/`);
}

export function rewriteHtml(html, tool, origin) {
  const prefix = `/embed/${tool}`;
  let out = html
    .replace(/(href|src|action)=("|')\/(?!\/)/g, `$1=$2${prefix}/`)
    .replace(/\\"(href|src)\\":\\"\/(?!\/)/g, `\\"$1\\":\\"${prefix}/`)
    .replace(/(["'`])\/(_next|api|assets)\//g, `$1${prefix}/$2/`)
    .replace(/url\(\/(?!\/)/g, `url(${prefix}/`);

  const boot = `<script>(function(){var P=${JSON.stringify(prefix)};function fix(u){if(u==null)return u;if(typeof u!=="string"){try{u=String(u);}catch(e){return u;}}if(u.indexOf(P)===0)return u;if(u.charAt(0)==="/"&&u.charAt(1)!=="/")return P+u;try{var abs=new URL(u,location.href);if(abs.origin===location.origin&&abs.pathname.indexOf(P)!==0&&abs.pathname.indexOf("/_next/")!==0){return P+abs.pathname+abs.search+abs.hash;}}catch(e){}return u;}var ofetch=window.fetch;window.fetch=function(input,init){try{if(typeof input==="string"||input instanceof URL)input=fix(String(input));else if(input&&typeof input.url==="string"){var url=new URL(input.url,location.href);if(url.origin===location.origin&&url.pathname.indexOf(P)!==0&&url.pathname.indexOf("/_next/")!==0){input=new Request(fix(url.pathname+url.search),input);}}}catch(e){}return ofetch.call(this,input,init);};var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url){arguments[1]=fix(url);return xo.apply(this,arguments);};var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if((n==="src"||n==="href")&&typeof v==="string")v=fix(v);return sa.call(this,n,v);};function hook(proto,prop){var d=Object.getOwnPropertyDescriptor(proto,prop);if(!d||!d.set)return;Object.defineProperty(proto,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){d.set.call(this,typeof v==="string"?fix(v):v);}});}hook(HTMLScriptElement.prototype,"src");hook(HTMLLinkElement.prototype,"href");var ps=history.pushState.bind(history);var rs=history.replaceState.bind(history);history.pushState=function(s,t,u){return ps(s,t,u?fix(String(u)):u);};history.replaceState=function(s,t,u){return rs(s,t,u?fix(String(u)):u);};})();</script>`;

  if (out.includes("<head>")) return out.replace("<head>", `<head>${boot}`);
  if (out.includes("<head ")) return out.replace(/<head([^>]*)>/, `<head$1>${boot}`);
  return boot + out;
}

function outboundHeaders(contentType) {
  return {
    "content-type": contentType || "application/octet-stream",
    "cache-control": "no-store",
  };
}

export async function proxyEmbed(requestUrl, method, headers, body) {
  const url = new URL(requestUrl, "http://toolhub.local");
  const matched = matchEmbed(url.pathname);
  if (!matched) return null;

  const targetUrl = new URL(matched.rest + url.search, matched.origin);
  if (targetUrl.origin !== matched.origin) return null;
  const target = targetUrl.toString();
  const upstreamHeaders = { accept: "*/*" };
  for (const [key, value] of Object.entries(headers || {})) {
    const lower = key.toLowerCase();
    if (!["accept-language", "content-type"].includes(lower)) continue;
    upstreamHeaders[lower] = value;
  }

  const init = {
    method,
    headers: upstreamHeaders,
    redirect: "follow",
  };
  if (method !== "GET" && method !== "HEAD" && body) {
    init.body = body;
    init.duplex = "half";
  }

  const upstream = await fetch(target, init);
  const contentType = upstream.headers.get("content-type") || "";

  if (contentType.includes("text/html")) {
    const html = rewriteHtml(await upstream.text(), matched.tool, matched.origin);
    return { status: upstream.status, headers: outboundHeaders("text/html; charset=utf-8"), body: html };
  }

  if (/javascript|css|json|text\/|xml|svg/.test(contentType)) {
    const text = rewriteText(await upstream.text(), matched.tool);
    return { status: upstream.status, headers: outboundHeaders(contentType), body: text };
  }

  const buffer = Buffer.from(await upstream.arrayBuffer());
  return { status: upstream.status, headers: outboundHeaders(contentType), body: buffer };
}

export { TOOLS };
