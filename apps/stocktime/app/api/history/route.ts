import { NextRequest, NextResponse } from "next/server";
import { getHistory } from "@/lib/yahoo";
import { normalizeTicker, RANGES } from "@/lib/tickers";
import type { RangeKey } from "@/lib/types";

export const dynamic = "force-dynamic";

const hits = new Map<string, { n: number; reset: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 80;

function clientKey(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function allow(key: string): boolean {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + WINDOW_MS });
    return true;
  }
  if (cur.n >= MAX_HITS) return false;
  cur.n += 1;
  return true;
}

export async function GET(req: NextRequest) {
  if (!allow(clientKey(req))) {
    return NextResponse.json({ error: "RATE_LIMIT" }, { status: 429 });
  }

  const symbolRaw = req.nextUrl.searchParams.get("symbol") || "";
  const rangeRaw = (req.nextUrl.searchParams.get("range") || "5y") as RangeKey;
  const symbol = normalizeTicker(symbolRaw);
  if (!symbol) {
    return NextResponse.json({ error: "INVALID_TICKER" }, { status: 400 });
  }
  if (!RANGES.includes(rangeRaw)) {
    return NextResponse.json({ error: "INVALID_RANGE" }, { status: 400 });
  }

  try {
    const payload = await getHistory(symbol, rangeRaw);
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : "FETCH_FAILED";
    if (code === "INVALID_TICKER") {
      return NextResponse.json({ error: "INVALID_TICKER" }, { status: 400 });
    }
    if (code === "NO_DATA") {
      return NextResponse.json({ error: "NO_DATA" }, { status: 404 });
    }
    return NextResponse.json({ error: "FETCH_FAILED" }, { status: 502 });
  }
}
