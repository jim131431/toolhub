import { NextRequest, NextResponse } from "next/server";
import { nowIso } from "@/lib/format";
import { normalizeTicker, TIMEFRAMES } from "@/lib/validate";
import { fetchYahooChart } from "@/lib/yahoo";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const symbol = normalizeTicker(request.nextUrl.searchParams.get("symbol"));
  const timeframe = (request.nextUrl.searchParams.get("timeframe") || "1D").toUpperCase();
  const spec = TIMEFRAMES[timeframe] || TIMEFRAMES["1D"];
  if (!symbol) {
    return NextResponse.json(
      {
        ok: false,
        source: "Yahoo Finance chart API",
        fetchedAt: nowIso(),
        error: "股票代码格式不正确。",
      },
      { status: 400 },
    );
  }

  try {
    const data = await fetchYahooChart(symbol, spec.range, spec.interval);
    return NextResponse.json(
      {
        ok: true,
        source: "Yahoo Finance chart API",
        fetchedAt: nowIso(),
        data,
      },
      { headers: { "Cache-Control": "public, max-age=15" } },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        source: "Yahoo Finance chart API",
        fetchedAt: nowIso(),
        error: "图表暂时不可用，请稍后再试。",
      },
      { status: 502 },
    );
  }
}
