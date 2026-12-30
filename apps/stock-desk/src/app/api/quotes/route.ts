import { NextRequest, NextResponse } from "next/server";
import { nowIso } from "@/lib/format";
import { DEFAULT_WATCHLIST, parseTickerList } from "@/lib/validate";
import { fetchYahooQuotes } from "@/lib/yahoo";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const symbols = parseTickerList(request.nextUrl.searchParams.get("symbols"));
  const list = symbols.length ? symbols : [...DEFAULT_WATCHLIST];
  try {
    const result = await fetchYahooQuotes(list);
    return NextResponse.json(
      {
        ok: true,
        source: result.source,
        fetchedAt: result.fetchedAt,
        warning: result.warning,
        data: result.quotes,
      },
      { headers: { "Cache-Control": "public, max-age=10" } },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        source: "Yahoo Finance",
        fetchedAt: nowIso(),
        error: "报价暂时不可用，请稍后再试。",
      },
      { status: 502 },
    );
  }
}
