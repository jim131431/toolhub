"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const GUIDE_KEY = "us-stock-desk-start-guide";

export function BeginnerGuide() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(window.localStorage.getItem(GUIDE_KEY) !== "1");
  }, []);

  if (!open) return null;

  return (
    <section className="panel mb-3 p-3 md:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium">第一次来，先看这 3 步</div>
          <p className="mt-1 text-sm leading-6 text-slate-400">公开行情，10 万美元模拟资金，不动用真钱。</p>
        </div>
        <button
          type="button"
          className="shrink-0 text-sm text-slate-500"
          onClick={() => {
            window.localStorage.setItem(GUIDE_KEY, "1");
            setOpen(false);
          }}
        >
          知道了
        </button>
      </div>
      <ol className="mt-3 grid gap-2 text-sm md:grid-cols-3">
        <li className="rounded-md border border-white/[0.07] bg-[#111824] p-3">
          <div className="text-sky-200">1. 先看大盘</div>
          <p className="mt-1 text-xs leading-5 text-slate-400">打开 SPY 或 QQQ，看今天美股整体是涨还是跌。</p>
          <Link href="/market?symbol=SPY" className="mt-2 inline-block text-xs text-sky-300">看 SPY 走势</Link>
        </li>
        <li className="rounded-md border border-white/[0.07] bg-[#111824] p-3">
          <div className="text-sky-200">2. 搜一只股票</div>
          <p className="mt-1 text-xs leading-5 text-slate-400">可以输入 NVDA，也可以输入中文名，比如英伟达、苹果、纳指。</p>
        </li>
        <li className="rounded-md border border-white/[0.07] bg-[#111824] p-3">
          <div className="text-sky-200">3. 试一笔模拟买入</div>
          <p className="mt-1 text-xs leading-5 text-slate-400">到交易台选金额，点买入。涨跌会按真实报价更新。</p>
          <Link href="/desk?symbol=NVDA" className="mt-2 inline-block text-xs text-emerald-200">去模拟买入</Link>
        </li>
      </ol>
    </section>
  );
}
