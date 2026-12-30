"use client";

import { useMemo, useState } from "react";
import type { Lang, SeriesPoint } from "@/lib/types";
import { formatDate, formatUsd } from "@/lib/backtest";
import { t } from "@/lib/i18n";

type Props = {
  series: SeriesPoint[];
  lang: Lang;
};

export function GrowthChart({ series, lang }: Props) {
  const copy = t(lang);
  const [hover, setHover] = useState<number | null>(null);
  const w = 800;
  const h = 320;
  const pad = { l: 18, r: 18, t: 18, b: 28 };

  const geom = useMemo(() => {
    const max = Math.max(...series.map((p) => Math.max(p.value, p.invested, p.bench)), 1);
    const innerW = w - pad.l - pad.r;
    const innerH = h - pad.t - pad.b;
    const x = (i: number) => pad.l + (i / Math.max(series.length - 1, 1)) * innerW;
    const y = (v: number) => pad.t + innerH - (v / max) * innerH;
    const path = (key: keyof SeriesPoint) =>
      series
        .map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(Number(p[key])).toFixed(1)}`)
        .join(" ");
    return { x, y, path, max };
  }, [series]);

  const active = hover !== null ? series[hover] : series[series.length - 1];

  return (
    <div>
      {active && (
        <p className="note" style={{ margin: "0 0 8px" }}>
          {formatDate(active.t, lang)} · {copy.seriesValue} {formatUsd(active.value, lang)} · {copy.seriesInvested}{" "}
          {formatUsd(active.invested, lang)} · {copy.seriesBench} {formatUsd(active.bench, lang)}
        </p>
      )}
      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          role="img"
          aria-label={copy.chartTitle}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * w;
            const i = Math.round(((px - pad.l) / (w - pad.l - pad.r)) * (series.length - 1));
            setHover(Math.max(0, Math.min(series.length - 1, i)));
          }}
        >
          <path d={geom.path("invested")} fill="none" stroke="#d4a054" strokeWidth="2" strokeDasharray="5 5" />
          <path d={geom.path("bench")} fill="none" stroke="#7aa2ff" strokeWidth="2.4" />
          <path d={geom.path("value")} fill="none" stroke="#3ecf8e" strokeWidth="3" />
          {hover !== null && active && (
            <>
              <line
                x1={geom.x(hover)}
                x2={geom.x(hover)}
                y1={pad.t}
                y2={h - pad.b}
                stroke="#33445f"
              />
              <circle cx={geom.x(hover)} cy={geom.y(active.value)} r="4.5" fill="#3ecf8e" />
            </>
          )}
        </svg>
      </div>
      <div className="legend">
        <span><i style={{ background: "#3ecf8e" }} />{copy.seriesValue}</span>
        <span><i style={{ background: "#d4a054" }} />{copy.seriesInvested}</span>
        <span><i style={{ background: "#7aa2ff" }} />{copy.seriesBench}</span>
      </div>
    </div>
  );
}
