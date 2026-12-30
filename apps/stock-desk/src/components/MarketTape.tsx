"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { changeClass, formatPct, formatUsd } from "@/lib/format";
import { fetchLocal } from "@/lib/clientFetch";
import type { QuoteRow } from "@/lib/types";

const TAPE = ["SPY", "QQQ", "IWM", "DIA", "SMH", "NVDA", "AAPL", "MSFT", "TSLA", "META", "AMZN", "MP"];

export function MarketTape() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetchLocal(`/api/quotes?symbols=${TAPE.join(",")}`);
      const json = (await res.json()) as { ok: boolean; data?: QuoteRow[] };
      if (cancelled) return;
      if (json.ok && json.data) {
        setQuotes(json.data);
        setFailed(false);
      } else {
        setFailed(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (!quotes.length) {
    return (
      <div className="border-b border-white/[0.07] bg-[#0c1118] px-4 py-1.5 text-[11px] text-slate-500">
        {failed ? "行情暂时没有更新，页面其余部分仍可使用。" : "正在读取实时行情…"}
      </div>
    );
  }

  const loop = [...quotes, ...quotes];

  return (
    <div className="tape-mask hide-scrollbar border-b border-white/[0.07] bg-[#0c1118]">
      <div className="tape-track items-center gap-5 px-4 py-1.5">
        {loop.map((item, index) => (
          <Link
            key={`${item.symbol}-${index}`}
            href={`/market?symbol=${item.symbol}`}
            className="flex items-baseline gap-2 text-[11px]"
          >
            <span className="font-medium text-slate-300">{item.symbol}</span>
            <span className="num text-slate-100">{formatUsd(item.price)}</span>
            <span className={`num ${changeClass(item.changePercent)}`}>{formatPct(item.changePercent)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
