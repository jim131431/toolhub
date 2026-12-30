import { Suspense } from "react";
import { MarketBoard } from "@/components/MarketBoard";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("实时行情", "中文搜索美股，查看实时报价、涨跌和自选列表。", "/market");

export default function MarketPage() {
  return (
    <Suspense fallback={<div className="panel p-6 text-sm text-slate-400">正在打开行情页…</div>}>
      <MarketBoard />
    </Suspense>
  );
}
