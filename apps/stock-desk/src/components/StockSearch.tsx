"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchLocal } from "@/lib/clientFetch";
import { readWatchlist, toggleWatch, WATCH_EVENT } from "@/lib/watchlist";
import type { SearchHit } from "@/lib/types";

export function StockSearch() {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [watch, setWatch] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setWatch(readWatchlist());
    sync();
    window.addEventListener(WATCH_EVENT, sync);
    return () => window.removeEventListener(WATCH_EVENT, sync);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setHits([]);
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await fetchLocal(`/api/search?q=${encodeURIComponent(q)}`);
        const json = (await res.json()) as { ok: boolean; data?: SearchHit[]; error?: string };
        if (!json.ok) {
          setHits([]);
          setError(json.error || "搜索暂时不可用。");
          return;
        }
        setError(null);
        setHits(json.data || []);
      })();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <div className="relative w-full md:w-[280px]">
      <input
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="搜索 NVDA 或 英伟达"
        aria-label="搜索股票"
        className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-3 py-1.5 text-sm"
      />
      {open && query.trim() ? (
        <div className="absolute right-0 z-50 mt-1 w-full min-w-[260px] rounded-md border border-white/10 bg-[#0c1118] p-2 shadow-2xl">
          {error ? <p className="px-2 py-2 text-xs text-amber-100">{error}</p> : null}
          {!error && !hits.length ? <p className="px-2 py-2 text-xs text-slate-400">没有找到。可以试试 NVDA、英伟达、苹果或纳指。</p> : null}
          {hits.map((hit) => {
            const starred = watch.includes(hit.symbol);
            return (
              <div key={hit.symbol} className="rounded-md px-2 py-2 hover:bg-white/[0.04]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">
                      {hit.zhName || hit.symbol}
                      <span className="ml-2 text-xs text-slate-500">{hit.symbol}</span>
                    </div>
                    <div className="truncate text-xs text-slate-500">{hit.name}</div>
                  </div>
                  <button
                    type="button"
                    className={`text-sm ${starred ? "text-amber-200" : "text-slate-500"}`}
                    aria-label={starred ? `取消自选 ${hit.symbol}` : `加入自选 ${hit.symbol}`}
                    onClick={() => setWatch(toggleWatch(hit.symbol))}
                  >
                    {starred ? "★" : "☆"}
                  </button>
                </div>
                <div className="mt-1 flex gap-3 text-xs">
                  <Link href={`/market?symbol=${hit.symbol}`} className="text-sky-300" onClick={() => setOpen(false)}>
                    看走势
                  </Link>
                  <Link href={`/desk?symbol=${hit.symbol}`} className="text-emerald-200" onClick={() => setOpen(false)}>
                    去模拟买入
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
