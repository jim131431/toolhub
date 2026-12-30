"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusNotice } from "@/components/StatusNotice";
import { TermTip } from "@/components/TermTip";
import { fetchLocal } from "@/lib/clientFetch";
import { formatBeijing, formatCompactUsd, formatDateLabel, formatShares } from "@/lib/format";
import type { IpoDeal, IpoSourceStatus, SecFiling } from "@/lib/types";

type IpoResponse = {
  ok: boolean;
  fetchedAt: string;
  error?: string;
  data?: {
    deals: IpoDeal[];
    sources: IpoSourceStatus[];
    nyseUpdated: string | null;
  };
};

type FilingResponse = {
  ok: boolean;
  source: string;
  fetchedAt: string;
  error?: string;
  data?: {
    ticker: string;
    cik: string;
    companyName: string;
    exchanges: string[];
    filings: SecFiling[];
  };
};

const FILTERS = [
  { id: "all", label: "全部" },
  { id: "upcoming", label: "即将上市" },
  { id: "priced", label: "已定价" },
  { id: "filed", label: "已递交" },
  { id: "withdrawn", label: "撤回/推迟" },
] as const;

function nyMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

function statusLabel(deal: IpoDeal): string {
  if (deal.statusGroup === "priced") return "已定价";
  if (deal.statusGroup === "upcoming") return "即将上市";
  if (deal.statusGroup === "withdrawn") return "推迟或撤回";
  if (deal.statusGroup === "filed") return "已递交";
  return deal.status;
}

function sourceLabel(name: string): string {
  if (name.includes("Nasdaq")) return "纳斯达克新股日历";
  if (name.includes("NYSE")) return "纽交所新股日历";
  if (name.includes("424B4")) return "SEC 最终招股书";
  if (name.includes("SEC")) return "SEC 新股申报";
  return name;
}

export function IpoBoard() {
  const [month, setMonth] = useState(nyMonth);
  const [payload, setPayload] = useState<IpoResponse | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<IpoDeal | null>(null);
  const [filingTicker, setFilingTicker] = useState("AAPL");
  const [filings, setFilings] = useState<FilingResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const res = await fetchLocal(`/api/ipo?month=${month}`);
        const json = (await res.json()) as IpoResponse;
        setPayload(json);
      } catch {
        setPayload({ ok: false, fetchedAt: new Date().toISOString(), error: "新股日历暂时不可用，请稍后再看。" });
      } finally {
        setLoading(false);
      }
    })();
  }, [month]);

  useEffect(() => {
    void (async () => {
      const res = await fetchLocal(`/api/sec/filings?ticker=${encodeURIComponent(filingTicker)}`);
      const json = (await res.json()) as FilingResponse;
      setFilings(json);
    })();
  }, [filingTicker]);

  const deals = useMemo(() => {
    const rows = payload?.data?.deals || [];
    return rows.filter((row) => {
      if (filter !== "all" && row.statusGroup !== filter) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return (
        row.companyName.toLowerCase().includes(q) ||
        (row.ticker || "").toLowerCase().includes(q) ||
        (row.exchange || "").toLowerCase().includes(q)
      );
    });
  }, [payload, filter, query]);

  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <h1 className="text-2xl font-semibold">美股新股、增发与 SEC 公告</h1>
        <p className="mt-1 text-sm text-slate-400">
          先看已经定价和最近递交的新股。推迟或撤回的排在后面。每条都标明公开来源。
        </p>
      </section>

      <section className="panel p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-md px-3 py-1 text-xs ${
                  filter === item.id ? "bg-sky-400/10 text-sky-200" : "bg-white/[0.03] text-slate-400"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-md border border-white/[0.07] bg-[#111824] px-2 py-1 text-sm"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索公司或代码"
              className="rounded-md border border-white/[0.07] bg-[#111824] px-3 py-1 text-sm"
            />
          </div>
        </div>

        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {(payload?.data?.sources || []).map((source) => (
            <div key={source.name} className="rounded-md border border-white/[0.07] bg-[#111824] p-3 text-xs">
              <div className="font-medium text-slate-200">{sourceLabel(source.name)}</div>
              <div className={source.ok ? "text-[#10B981]" : "text-[#F59E0B]"}>
                {source.ok ? `已取得 ${source.count} 条` : "暂时连不上"}
              </div>
              <div className="mt-1 text-slate-500">{formatBeijing(source.fetchedAt)}</div>
              {source.error ? <div className="mt-1 text-slate-400">{source.error}</div> : null}
            </div>
          ))}
        </div>
        {payload?.data?.sources.some((source) => source.name.includes("Nasdaq") && !source.ok) ? (
          <p className="mt-2 text-xs text-amber-100">纳斯达克日历这次没有连上。下面改用纽交所和 SEC 的公开记录，已核实的已定价新股会排在前面。</p>
        ) : null}
        {payload?.fetchedAt ? (
          <p className="mt-2 text-xs text-slate-500">本页读取时间：{formatBeijing(payload.fetchedAt)}</p>
        ) : null}
        {payload?.data?.nyseUpdated ? (
          <p className="mt-1 text-xs text-slate-500">纽交所日历更新：{payload.data.nyseUpdated}</p>
        ) : null}
      </section>

      {loading ? <div className="panel p-4 text-sm text-slate-400">正在读取公开新股数据…</div> : null}
      {payload && !payload.ok ? (
        <StatusNotice title="新股数据暂时不可用" detail={payload.error} tone="error" />
      ) : null}

      <section className="panel p-4">
        <div className="space-y-3 md:hidden">
          {deals.map((deal) => (
            <button
              key={deal.id}
              type="button"
              className="w-full rounded-md border border-white/[0.07] bg-[#111824] p-3 text-left"
              onClick={() => {
                setSelected(deal);
                if (deal.ticker) setFilingTicker(deal.ticker);
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-medium">{deal.companyName}</div>
                  <div className="mt-1 text-xs text-slate-400">
                    {deal.ticker || "暂无代码"} · {deal.exchange || "交易所未提供"}
                  </div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-xs text-sky-200">{statusLabel(deal)}</div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-300">
                <div>定价区间：{deal.priceRange || (deal.offerPrice ? String(deal.offerPrice) : "—")}</div>
                <div>日期：{formatDateLabel(deal.pricedDate || deal.expectedDate || deal.filedDate)}</div>
                <div>股数：{formatShares(deal.sharesOffered)}</div>
                <div>规模：{formatCompactUsd(deal.dealSize)}</div>
              </div>
              <div className="mt-2 text-[11px] text-slate-500">{sourceLabel(deal.source)}</div>
            </button>
          ))}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="min-w-[980px] w-full text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="py-2 pr-3">公司</th>
                <th className="pr-3">代码</th>
                <th className="pr-3">交易所</th>
                <th className="pr-3">
                  <TermTip term="IPO 定价区间" />
                </th>
                <th className="pr-3">发行股数</th>
                <th className="pr-3">规模</th>
                <th className="pr-3">日期</th>
                <th className="pr-3">状态</th>
                <th>来源</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((deal) => (
                <tr
                  key={deal.id}
                  className="cursor-pointer border-t border-white/5 hover:bg-white/5"
                  onClick={() => {
                    setSelected(deal);
                    if (deal.ticker) setFilingTicker(deal.ticker);
                  }}
                >
                  <td className="py-2 pr-3 whitespace-nowrap">{deal.companyName}</td>
                  <td className="pr-3 whitespace-nowrap">{deal.ticker || "—"}</td>
                  <td className="pr-3 whitespace-nowrap">{deal.exchange || "—"}</td>
                  <td className="pr-3 whitespace-nowrap">{deal.priceRange || (deal.offerPrice ? String(deal.offerPrice) : "—")}</td>
                  <td className="pr-3 whitespace-nowrap">{formatShares(deal.sharesOffered)}</td>
                  <td className="pr-3 whitespace-nowrap">{formatCompactUsd(deal.dealSize)}</td>
                  <td className="pr-3 whitespace-nowrap">{formatDateLabel(deal.pricedDate || deal.expectedDate || deal.filedDate)}</td>
                  <td className="pr-3 whitespace-nowrap">{statusLabel(deal)}</td>
                  <td className="text-xs text-slate-400 whitespace-nowrap">{sourceLabel(deal.source)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && deals.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">当前筛选下没有记录。这表示公开源此刻没有返回符合条件的项目，不是页面在隐藏数据。</p>
        ) : null}
      </section>

      {selected ? (
        <section className="panel p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{selected.companyName}</h2>
              <p className="text-sm text-slate-400">
                {selected.ticker || "暂无代码"} · {selected.exchange || "交易所未提供"} · {sourceLabel(selected.source)}
              </p>
            </div>
            <button type="button" className="text-sm text-slate-400" onClick={() => setSelected(null)}>
              关闭
            </button>
          </div>
          <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">
            <div>定价区间：{selected.priceRange || "未提供"}</div>
            <div>发行价：{selected.offerPrice ?? "尚未定价"}</div>
            <div>股数：{formatShares(selected.sharesOffered)}</div>
            <div>规模：{formatCompactUsd(selected.dealSize)}</div>
            <div>递交日：{selected.filedDate || "—"}</div>
            <div>预计/定价日：{selected.pricedDate || selected.expectedDate || "—"}</div>
            <div>承销商：{selected.underwriters || "—"}</div>
            <div>行业：{selected.industry || "—"}</div>
          </div>
          {selected.note ? <p className="mt-3 text-sm text-amber-100">{selected.note}</p> : null}
          {selected.filingUrl ? (
            <a
              className="mt-3 inline-block text-sm text-sky-300 underline"
              href={selected.filingUrl}
              target="_blank"
              rel="noreferrer"
            >
              打开官方文件或公司申报页
            </a>
          ) : null}
        </section>
      ) : null}

      <section className="panel p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold">个股 SEC 公告</h2>
            <p className="text-sm text-slate-400">
              可查看 <TermTip term="SEC S-1" />、<TermTip term="424B4" />、<TermTip term="8-K" />、10-Q、10-K 等公开文件。
            </p>
          </div>
          <div className="flex gap-2">
            <input
              value={filingTicker}
              onChange={(e) => setFilingTicker(e.target.value.toUpperCase())}
              className="rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm"
            />
          </div>
        </div>
        {filings && !filings.ok ? (
          <div className="mt-3">
            <StatusNotice title="SEC 公告暂时不可用" detail={filings.error} tone="error" />
          </div>
        ) : null}
        {filings?.ok && filings.data ? (
          <div className="mt-3">
            <p className="text-xs text-slate-500">
              {filings.data.companyName} · CIK {filings.data.cik} · 来源 SEC 公告 · {formatBeijing(filings.fetchedAt)}
            </p>
            <div className="mt-3 space-y-2 md:hidden">
              {filings.data.filings.map((item) => (
                <div key={item.accessionNumber} className="rounded-md border border-white/[0.07] bg-[#111824] p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{item.form}</span>
                    <span className="text-xs text-slate-400">{item.filingDate}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">{item.description || item.items || "无补充说明"}</div>
                  <a className="mt-2 inline-block text-sky-300 underline" href={item.url} target="_blank" rel="noreferrer">
                    打开原文
                  </a>
                </div>
              ))}
            </div>
            <div className="mt-3 hidden overflow-x-auto md:block">
              <table className="min-w-[720px] w-full text-left text-sm">
                <thead className="text-xs text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">表格</th>
                    <th className="pr-3">提交日</th>
                    <th className="pr-3">说明</th>
                    <th>链接</th>
                  </tr>
                </thead>
                <tbody>
                  {filings.data.filings.map((item) => (
                    <tr key={item.accessionNumber} className="border-t border-white/5">
                      <td className="py-2 pr-3 whitespace-nowrap">{item.form}</td>
                      <td className="pr-3 whitespace-nowrap">{item.filingDate}</td>
                      <td className="pr-3">{item.description || item.items || "—"}</td>
                      <td>
                        <a className="text-sky-300 underline" href={item.url} target="_blank" rel="noreferrer">
                          打开原文
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filings.data.filings.length === 0 ? (
                <p className="mt-2 text-sm text-slate-400">这家公司最近的公开记录里，没有筛到上述类型的文件。</p>
              ) : null}
            </div>
            {filings.data.filings.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400 md:hidden">这家公司最近的公开记录里，没有筛到上述类型的文件。</p>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
