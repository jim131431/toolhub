import { NextRequest, NextResponse } from "next/server";
import { chineseLabel, matchAliases } from "@/lib/aliases";
import { nowIso } from "@/lib/format";
import { searchYahoo } from "@/lib/yahoo";
import type { SearchHit } from "@/lib/types";

export const dynamic = "force-dynamic";

function withChinese(hits: SearchHit[]): SearchHit[] {
  return hits.map((hit) => ({ ...hit, zhName: hit.zhName || chineseLabel(hit.symbol) }));
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 1 || q.length > 40) {
    return NextResponse.json(
      {
        ok: false,
        source: "股票搜索",
        fetchedAt: nowIso(),
        error: "请输入 1 到 40 个字符，例如 NVDA 或 英伟达。",
      },
      { status: 400 },
    );
  }

  const aliases = matchAliases(q);
  const chineseQuery = /[\u4e00-\u9fff]/.test(q);
  try {
    const yahooQuery = chineseQuery ? aliases[0]?.symbol || "" : q;
    const yahooHits = yahooQuery ? await searchYahoo(yahooQuery) : [];
    const merged: SearchHit[] = [];
    for (const alias of aliases) {
      const found = yahooHits.find((hit) => hit.symbol === alias.symbol);
      merged.push({
        symbol: alias.symbol,
        name: found?.name || alias.label,
        exchange: found?.exchange || null,
        quoteType: found?.quoteType || "EQUITY",
        zhName: alias.label,
      });
    }
    for (const hit of yahooHits) {
      if (!merged.some((item) => item.symbol === hit.symbol)) merged.push(hit);
    }
    return NextResponse.json(
      {
        ok: true,
        source: "股票搜索",
        fetchedAt: nowIso(),
        data: withChinese(merged).slice(0, 8),
      },
      { headers: { "Cache-Control": "public, max-age=30" } },
    );
  } catch {
    if (aliases.length) {
      return NextResponse.json({
        ok: true,
        source: "股票搜索",
        fetchedAt: nowIso(),
        data: aliases.map((alias) => ({
          symbol: alias.symbol,
          name: alias.label,
          exchange: null,
          quoteType: "EQUITY",
          zhName: alias.label,
        })),
      });
    }
    return NextResponse.json(
      {
        ok: false,
        source: "股票搜索",
        fetchedAt: nowIso(),
        error: "搜索暂时不可用。可以改用股票代码，例如 NVDA。",
      },
      { status: 502 },
    );
  }
}
