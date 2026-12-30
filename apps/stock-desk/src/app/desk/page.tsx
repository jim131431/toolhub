import { Suspense } from "react";
import { DeskBoard } from "@/components/DeskBoard";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "模拟交易台",
  "用 10 万美元虚拟资金练习美股买卖。新手和专业模式都能生成战绩分享图。免登录，纯模拟盘。",
  "/desk",
);

export default function DeskPage() {
  return (
    <Suspense fallback={<div className="panel p-6 text-sm text-slate-400">正在打开模拟交易台…</div>}>
      <DeskBoard />
    </Suspense>
  );
}
