export type ShareCardInput = {
  equity: number;
  startingEquity: number;
  realized: number;
  unrealized: number;
  openPositions: number;
  closedTrades: number;
  wins: number;
  starter: boolean;
};

const SITE = "stock-desk-aba4.apps.grok.bot";

function money(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function equityText(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function shareSnippet(input: ShareCardInput): string {
  if (input.starter) {
    return `我打开了美股模拟盘，$100,000 虚拟资金已准备好，免登录就能练手。https://${SITE}/desk`;
  }
  const pnl = input.equity - input.startingEquity;
  const pct = input.startingEquity ? (pnl / input.startingEquity) * 100 : 0;
  return `我的美股模拟盘净值 ${equityText(input.equity)}，累计 ${money(pnl)}（${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%）。纯模拟，免登录体验：https://${SITE}/desk`;
}

export function drawShareCard(canvas: HTMLCanvasElement, input: ShareCardInput): void {
  const scale = 2;
  const width = 1080;
  const height = 1350;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";

  ctx.fillStyle = "#06090E";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#38BDF8";
  ctx.fillRect(0, 0, width, 10);
  ctx.fillStyle = "#0C1118";
  roundRect(ctx, 48, 48, width - 96, height - 96, 28);
  ctx.fill();

  ctx.fillStyle = "#7DD3FC";
  ctx.font = `500 28px ${family}`;
  ctx.fillText("STOCK DESK", 96, 130);
  ctx.fillStyle = "#F8FAFC";
  ctx.font = `700 52px ${family}`;
  ctx.fillText("美股模拟盘战绩卡 · Stock Desk", 96, 200);

  const pnl = input.equity - input.startingEquity;
  const pct = input.startingEquity ? (pnl / input.startingEquity) * 100 : 0;
  const up = pnl >= 0;

  if (input.starter) {
    ctx.fillStyle = "#38BDF8";
    ctx.font = `700 42px ${family}`;
    ctx.fillText("$100,000 模拟盘已开启 · 准备首单", 96, 290);
  }
  ctx.fillStyle = "#94A3B8";
  ctx.font = `400 30px ${family}`;
  ctx.fillText("模拟净值", 96, input.starter ? 360 : 290);
  ctx.fillStyle = "#F8FAFC";
  ctx.font = `700 64px ${family}`;
  ctx.fillText(equityText(input.equity), 96, input.starter ? 440 : 380);
  ctx.fillStyle = up ? "#10B981" : "#EF4444";
  ctx.font = `700 40px ${family}`;
  ctx.fillText(`${money(pnl)}   ${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`, 96, input.starter ? 500 : 460);

  const rows = [
    ["已实现盈亏", money(input.realized)],
    ["浮动盈亏", money(input.unrealized)],
    ["持仓", `${input.openPositions} 只`],
    ["已平仓", input.closedTrades ? `${input.wins} 胜 / ${input.closedTrades} 笔` : "还没有平仓"],
  ];
  rows.forEach((row, index) => {
    const y = 560 + index * 110;
    ctx.fillStyle = "#111824";
    roundRect(ctx, 96, y, width - 192, 88, 16);
    ctx.fill();
    ctx.fillStyle = "#94A3B8";
    ctx.font = `400 28px ${family}`;
    ctx.fillText(row[0], 128, y + 54);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `600 32px ${family}`;
    ctx.fillText(row[1], 420, y + 54);
  });

  ctx.fillStyle = "#CBD5E1";
  ctx.font = `500 30px ${family}`;
  ctx.fillText(`${SITE} · 免登录免费体验（纯模拟盘）`, 96, 1240);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
