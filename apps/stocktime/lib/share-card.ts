import type { Lang } from "./types";
import { formatPct, formatUsd } from "./backtest";
import { t } from "./i18n";

export type ShareModel = {
  lang: Lang;
  symbol: string;
  name: string;
  mode: "dca" | "lump";
  amount: number;
  yearsLabel: string;
  invested: number;
  finalValue: number;
  totalReturnPct: number;
  cagr: number | null;
  cagrLabel: "cagr" | "irr";
  benchLabel: string;
  benchFinal: number;
  series: { value: number; bench: number }[];
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawShareCard(canvas: HTMLCanvasElement, model: ShareModel) {
  const dpr = 2;
  const W = 1080;
  const H = 1350;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = "100%";
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#101826");
  g.addColorStop(1, "#07090f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(212,160,84,0.12)";
  ctx.beginPath();
  ctx.arc(920, 80, 220, 0, Math.PI * 2);
  ctx.fill();

  const copy = t(model.lang);
  ctx.fillStyle = "#d4a054";
  ctx.font = "700 28px Manrope, 'Noto Sans SC', sans-serif";
  ctx.fillText(model.lang === "zh" ? "美股时光机" : "STOCKTIME", 72, 92);

  ctx.fillStyle = "#93a0b5";
  ctx.font = "500 22px Manrope, 'Noto Sans SC', sans-serif";
  ctx.fillText(model.lang === "zh" ? "真实历史回测 · 仅供学习" : "Real history · Education only", 72, 128);

  const headline =
    model.mode === "dca"
      ? model.lang === "zh"
        ? `如果每月定投 ${formatUsd(model.amount, "zh")} 买 ${model.symbol}`
        : `If I invested ${formatUsd(model.amount, "en")}/mo in ${model.symbol}`
      : model.lang === "zh"
        ? `如果一次性投入 ${formatUsd(model.amount, "zh")} 买 ${model.symbol}`
        : `If I put ${formatUsd(model.amount, "en")} into ${model.symbol}`;

  ctx.fillStyle = "#eef3fb";
  ctx.font = "650 46px Fraunces, 'Noto Serif SC', serif";
  wrapText(ctx, headline, 72, 210, 930, 56);

  ctx.fillStyle = "#93a0b5";
  ctx.font = "500 26px Manrope, 'Noto Sans SC', sans-serif";
  ctx.fillText(
    model.lang === "zh" ? `回看 ${model.yearsLabel}` : `Over ${model.yearsLabel}`,
    72,
    340,
  );

  // chart panel
  roundRect(ctx, 72, 380, 936, 420, 28);
  ctx.fillStyle = "#0b111b";
  ctx.fill();
  ctx.strokeStyle = "#243044";
  ctx.stroke();

  const vals = model.series.map((p) => p.value);
  const benches = model.series.map((p) => p.bench);
  const max = Math.max(...vals, ...benches, 1);
  const min = 0;
  const plot = { x: 110, y: 420, w: 860, h: 340 };
  const toX = (i: number) => plot.x + (i / Math.max(model.series.length - 1, 1)) * plot.w;
  const toY = (v: number) => plot.y + plot.h - ((v - min) / (max - min)) * plot.h;

  ctx.strokeStyle = "#7aa2ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  model.series.forEach((p, i) => {
    const x = toX(i);
    const y = toY(p.bench);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.strokeStyle = "#3ecf8e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  model.series.forEach((p, i) => {
    const x = toX(i);
    const y = toY(p.value);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  const cards = [
    { label: copy.invested, value: formatUsd(model.invested, model.lang) },
    { label: copy.finalValue, value: formatUsd(model.finalValue, model.lang) },
    { label: copy.totalReturn, value: formatPct(model.totalReturnPct) },
    {
      label: model.cagrLabel === "irr" ? copy.irr : copy.cagr,
      value: formatPct(model.cagr),
    },
  ];
  cards.forEach((card, i) => {
    const x = 72 + (i % 2) * 478;
    const y = 840 + Math.floor(i / 2) * 150;
    roundRect(ctx, x, y, 454, 132, 22);
    ctx.fillStyle = "#111826";
    ctx.fill();
    ctx.fillStyle = "#93a0b5";
    ctx.font = "500 22px Manrope, 'Noto Sans SC', sans-serif";
    ctx.fillText(card.label, x + 28, y + 46);
    ctx.fillStyle = i === 2 || i === 3 ? "#3ecf8e" : "#eef3fb";
    ctx.font = "700 40px Manrope, sans-serif";
    ctx.fillText(card.value, x + 28, y + 98);
  });

  ctx.fillStyle = "#93a0b5";
  ctx.font = "500 20px Manrope, 'Noto Sans SC', sans-serif";
  const foot =
    model.lang === "zh"
      ? `对照 ${model.benchLabel} 期末 ${formatUsd(model.benchFinal, "zh")} · 历史表现不代表未来`
      : `Vs ${model.benchLabel}: ${formatUsd(model.benchFinal, "en")} · Past results ≠ future results`;
  ctx.fillText(foot, 72, 1288);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const chars = [...text];
  let line = "";
  let yy = y;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = ch;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export function shareSnippet(model: ShareModel): string {
  const money = formatUsd(model.amount, model.lang);
  const final = formatUsd(model.finalValue, model.lang);
  const ret = formatPct(model.totalReturnPct);
  if (model.lang === "zh") {
    const how = model.mode === "dca" ? `每月定投 ${money}` : `一次性投入 ${money}`;
    return `${how} 买 ${model.symbol}，回看 ${model.yearsLabel}，期末约 ${final}（${ret}）。真实历史，仅供学习。#美股时光机`;
  }
  const how = model.mode === "dca" ? `${money}/mo` : money;
  return `If I invested ${how} in ${model.symbol} for ${model.yearsLabel}, it would have grown to ${final} (${ret}). Real history, education only. #StockTime`;
}
