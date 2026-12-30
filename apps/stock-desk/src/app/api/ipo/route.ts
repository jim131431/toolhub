import { NextRequest, NextResponse } from "next/server";
import { cacheSet, cacheGetStale } from "@/lib/cache";
import { nowIso } from "@/lib/format";
import { loadIpoBoard } from "@/lib/ipo";

export const dynamic = "force-dynamic";

function currentMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  return `${year}-${month}`;
}

export async function GET(request: NextRequest) {
  const monthParam = request.nextUrl.searchParams.get("month") || currentMonth();
  if (!/^\d{4}-\d{2}$/.test(monthParam)) {
    return NextResponse.json(
      {
        ok: false,
        source: "IPO calendar",
        fetchedAt: nowIso(),
        error: "月份格式应为 YYYY-MM。",
      },
      { status: 400 },
    );
  }

  try {
    const data = await loadIpoBoard(monthParam);
    const anyOk = data.sources.some((item) => item.ok);
    const payload = {
      ok: anyOk,
      source: "Nasdaq / NYSE / SEC EDGAR",
      fetchedAt: nowIso(),
      month: monthParam,
      data,
      error: anyOk ? undefined : "所有新股数据源暂时都不可用。",
    };
    cacheSet(`api:ipo:${monthParam}`, payload, 60_000);
    return NextResponse.json(payload, { headers: { "Cache-Control": "public, max-age=30" } });
  } catch {
    const stale = cacheGetStale<Record<string, unknown>>(`api:ipo:${monthParam}`);
    if (stale) return NextResponse.json(stale);
    return NextResponse.json(
      {
        ok: false,
        source: "新股日历",
        fetchedAt: nowIso(),
        error: "新股日历暂时不可用，请稍后再看。",
      },
      { status: 502 },
    );
  }
}
