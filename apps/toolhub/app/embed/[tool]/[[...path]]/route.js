import { proxyEmbed, TOOLS } from "../../../../embed-core.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 1_000_000;

async function handle(request, context) {
  const params = await context.params;
  const tool = params?.tool;
  if (!tool || !TOOLS[tool]) {
    return new Response("Unknown tool", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  const incoming = new URL(request.url);
  const suffix = Array.isArray(params.path) && params.path.length ? `/${params.path.join("/")}` : "/";
  const embedPath = `/embed/${tool}${suffix === "/" ? "/" : suffix}`;

  let body;
  if (request.method !== "GET" && request.method !== "HEAD") {
    const buffer = Buffer.from(await request.arrayBuffer());
    if (buffer.byteLength > MAX_BODY_BYTES) {
      return new Response("Request too large", { status: 413, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    body = buffer;
  }

  try {
    const proxied = await proxyEmbed(`${embedPath}${incoming.search}`, request.method, Object.fromEntries(request.headers), body);
    if (!proxied) {
      return new Response("Unknown tool", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    return new Response(proxied.body, { status: proxied.status, headers: proxied.headers });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Tool unavailable", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

export const GET = handle;
export const POST = handle;
export const HEAD = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
