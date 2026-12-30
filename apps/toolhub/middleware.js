import { NextResponse } from "next/server";

const TOOLS = new Set(["stock-desk", "stocktime", "ai-cost", "geocheck"]);
const HUB_FILE = /\.(?:png|jpg|jpeg|svg|ico|txt|xml|webmanifest|js|css|map|woff2?)$/i;

export function middleware(request) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/embed/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/" ||
    HUB_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const referer = request.headers.get("referer") || "";
  const match = referer.match(/\/embed\/(stock-desk|stocktime|ai-cost|geocheck)(?:\/|$|\?)/);
  if (!match || !TOOLS.has(match[1])) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/embed/${match[1]}${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
