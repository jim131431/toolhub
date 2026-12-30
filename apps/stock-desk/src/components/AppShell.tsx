"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BeginnerGuide } from "@/components/BeginnerGuide";
import { MarketTape } from "@/components/MarketTape";
import { StockSearch } from "@/components/StockSearch";

const NAV = [
  { href: "/", label: "总览", short: "总览" },
  { href: "/market", label: "实时行情", short: "行情" },
  { href: "/desk", label: "模拟盘交易台", short: "交易台" },
  { href: "/ipo", label: "新股发行", short: "新股" },
  { href: "/news", label: "财经快讯", short: "快讯" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen pb-20 md:pb-6">
      <div className="sticky top-0 z-40">
        <MarketTape />
        <header className="border-b border-white/[0.07] bg-[#06090e]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-4 py-2.5 md:flex-row md:items-center md:justify-between md:gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] tracking-[0.22em] text-sky-300">US EQUITY DESK</div>
                <div className="text-sm font-semibold tracking-tight md:text-base">美股实时交易台</div>
              </div>
            </div>
            <div className="flex flex-col gap-2 md:flex-row md:items-center">
              <StockSearch />
              <nav className="hidden items-center gap-1 md:flex">
                {NAV.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-md px-3 py-1.5 text-[13px] ${
                        active
                          ? "bg-sky-400/10 text-sky-200"
                          : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        </header>
      </div>
      <main className="mx-auto max-w-[1400px] overflow-x-hidden px-4 py-4">
        {pathname === "/" ? <BeginnerGuide /> : null}
        {children}
      </main>
      <footer className="mx-auto max-w-[1400px] px-4 pb-4 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.07] pt-3">
          <span>更多免费工具</span>
          <a href="https://stocktime.apps.grok.bot" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300">
            美股时光机
          </a>
          <a href="https://ai-cost-saver.apps.grok.bot" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300">
            AI 省钱计算器
          </a>
          <a href="https://geocheck.apps.grok.bot" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300">
            AI 搜索体检站
          </a>
        </div>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 w-full border-t border-white/[0.07] bg-[#06090e]/95 md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-1 py-3 text-center text-[11px] ${
                  active ? "text-sky-300" : "text-slate-500"
                }`}
              >
                {item.short}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
