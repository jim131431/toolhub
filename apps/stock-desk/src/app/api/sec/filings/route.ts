import { NextRequest, NextResponse } from "next/server";
import { cacheGetStale, cacheSet } from "@/lib/cache";
import { nowIso } from "@/lib/format";
import { fetchSecFilings } from "@/lib/sec";
import { normalizeTicker } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ticker = normalizeTicker(request.nextUrl.searchParams.get("ticker"));
  if (!ticker) {
    return NextResponse.json(
      {
        ok: false,
        source: "SEC EDGAR",
        fetchedAt: nowIso(),
        error: "股票代码格式不正确。",
      },
      { status: 400 },
    );
  }
  try {
    const data = await fetchSecFilings(ticker);
    const payload = {
      ok: true,
      source: "SEC EDGAR submissions API",
      fetchedAt: nowIso(),
      data,
    };
    cacheSet(`api:sec:${ticker}`, payload, 10 * 60_000);
    return NextResponse.json(payload);
  } catch (error) {
    const stale = cacheGetStale<Record<string, unknown>>(`api:sec:${ticker}`);
    if (stale) return NextResponse.json({ ...stale, warning: "SEC 这次没有更新，下面是刚才取到的公告。" });
    return NextResponse.json(
      {
        ok: false,
        source: "SEC EDGAR submissions API",
        fetchedAt: nowIso(),
        error: error instanceof Error ? error.message : "SEC 公告暂时不可用。",
      },
      { status: 502 },
    );
  }
}
