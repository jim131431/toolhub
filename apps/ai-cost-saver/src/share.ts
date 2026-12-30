import { formatUsd, type VerdictKind } from "./calc.ts";
import type { Lang } from "./i18n.ts";
import { copy } from "./i18n.ts";

export type SharePayload = {
  lang: Lang;
  modelName: string;
  planName: string;
  planPrice: number;
  apiCost: number;
  dailyMessages: number;
  codingPerWeek: number;
  docsPerWeek: number;
  heavy: boolean;
  verdict: VerdictKind;
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawShareCard(canvas: HTMLCanvasElement, payload: SharePayload): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const t = copy[payload.lang];
  canvas.width = 1200;
  canvas.height = 630;

  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#10160f");
  bg.addColorStop(1, "#1b2718");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.fillStyle = "#d4f07a";
  ctx.fillRect(0, 0, 12, 630);

  ctx.fillStyle = "#d4f07a";
  ctx.font = "600 22px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(payload.lang === "zh" ? "AI 省钱计算器" : "AI COST SAVER", 56, 64);

  ctx.fillStyle = "#f4f1e6";
  ctx.font = "700 54px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(t.cardTitle, 56, 132);

  ctx.fillStyle = "#c9c3b2";
  ctx.font = "500 24px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(t.cardSub, 56, 172);

  const usage = `${payload.dailyMessages} ${t.chatsUnit}  ·  ${payload.codingPerWeek} ${t.codingUnit}  ·  ${payload.docsPerWeek} ${t.docsUnit}${
    payload.heavy ? (payload.lang === "zh" ? "  ·  深度用量" : "  ·  heavy use") : ""
  }`;
  ctx.fillStyle = "#9aa392";
  ctx.font = "500 20px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(`${t.cardUsage}: ${usage}`, 56, 214);

  roundRect(ctx, 56, 250, 500, 210, 24);
  ctx.fillStyle = "#182016";
  ctx.fill();
  roundRect(ctx, 580, 250, 564, 210, 24);
  ctx.fillStyle = "#182016";
  ctx.fill();

  ctx.fillStyle = "#9aa392";
  ctx.font = "600 18px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(payload.planName, 84, 292);
  ctx.fillText(payload.modelName, 608, 292);

  ctx.fillStyle = "#f4f1e6";
  ctx.font = "700 64px 'SF Mono', Consolas, ui-monospace, monospace";
  ctx.fillText(formatUsd(payload.planPrice), 84, 372);
  ctx.fillStyle = "#d4f07a";
  ctx.fillText(formatUsd(payload.apiCost), 608, 372);

  ctx.fillStyle = "#9aa392";
  ctx.font = "500 18px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(payload.lang === "zh" ? "每月订阅" : "per month, subscription", 84, 414);
  ctx.fillText(payload.lang === "zh" ? "每月 API 估算" : "per month, estimated API", 608, 414);

  const verdictLabel =
    payload.verdict === "save" ? t.cardSave : payload.verdict === "keep" ? t.cardKeep : t.cardClose;
  const delta = payload.planPrice - payload.apiCost;
  const headline =
    payload.verdict === "save"
      ? t.verdictSave.replace("{amount}", formatUsd(delta))
      : payload.verdict === "keep"
        ? t.verdictKeep.replace("{plan}", payload.planName).replace("{api}", formatUsd(payload.apiCost))
        : t.verdictClose;

  ctx.fillStyle = payload.verdict === "keep" ? "#f0c14d" : "#d4f07a";
  ctx.font = "700 32px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(verdictLabel, 56, 520);
  ctx.fillStyle = "#f4f1e6";
  ctx.font = "600 26px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  wrapText(ctx, headline, 56, 560, 1080, 32);

  ctx.fillStyle = "#7d8678";
  ctx.font = "500 16px system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(
    payload.lang === "zh"
      ? "估算结果，token 非精确账单 · 价格核对于 2026 年末"
      : "Estimate only — token counts are not a bill · Pricing verified late 2026",
    56,
    604,
  );
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const chars = [...text];
  let line = "";
  let cursorY = y;
  for (const ch of chars) {
    const next = line + ch;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = ch;
      cursorY += lineHeight;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
}

export async function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create PNG");
  return blob;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
