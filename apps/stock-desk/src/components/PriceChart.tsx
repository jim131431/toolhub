"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { ChartBar } from "@/lib/types";
import { isDailyInterval } from "@/lib/validate";

type Props = {
  bars: ChartBar[];
  interval: string;
  showMa5: boolean;
  showMa20: boolean;
  showMa60: boolean;
  showVolume: boolean;
  mode: "candle" | "line";
};

function movingAverage(bars: ChartBar[], window: number) {
  const out: Array<{ time: UTCTimestamp; value: number }> = [];
  for (let i = window - 1; i < bars.length; i += 1) {
    let sum = 0;
    for (let j = 0; j < window; j += 1) sum += bars[i - j].close;
    out.push({ time: bars[i].time as UTCTimestamp, value: sum / window });
  }
  return out;
}

export function PriceChart({
  bars,
  interval,
  showMa5,
  showMa20,
  showMa60,
  showVolume,
  mode,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0c1118" },
        textColor: "#94a3b8",
        fontFamily: "JetBrains Mono, Noto Sans SC, sans-serif",
      },
      grid: {
        vertLines: { color: "rgba(148,163,184,0.08)" },
        horzLines: { color: "rgba(148,163,184,0.08)" },
      },
      rightPriceScale: { borderColor: "rgba(148,163,184,0.2)" },
      timeScale: {
        borderColor: "rgba(148,163,184,0.2)",
        timeVisible: !isDailyInterval(interval),
        secondsVisible: false,
      },
      crosshair: { mode: 1 },
    });
    chartRef.current = chart;

    if (mode === "candle") {
      const series = chart.addSeries(CandlestickSeries, {
        upColor: "#10B981",
        downColor: "#EF4444",
        borderVisible: false,
        wickUpColor: "#10B981",
        wickDownColor: "#EF4444",
      });
      series.setData(
        bars.map((bar) => ({
          time: bar.time as UTCTimestamp,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
        })),
      );
    } else {
      const series = chart.addSeries(LineSeries, {
        color: "#38BDF8",
        lineWidth: 2,
      });
      series.setData(
        bars.map((bar) => ({
          time: bar.time as UTCTimestamp,
          value: bar.close,
        })),
      );
    }

    if (showMa5) {
      const ma = chart.addSeries(LineSeries, { color: "#fbbf24", lineWidth: 1 });
      ma.setData(movingAverage(bars, 5));
    }
    if (showMa20) {
      const ma = chart.addSeries(LineSeries, { color: "#60a5fa", lineWidth: 1 });
      ma.setData(movingAverage(bars, 20));
    }
    if (showMa60) {
      const ma = chart.addSeries(LineSeries, { color: "#c084fc", lineWidth: 1 });
      ma.setData(movingAverage(bars, 60));
    }

    if (showVolume) {
      const volume = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      chart.priceScale("volume").applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      volume.setData(
        bars.map((bar) => ({
          time: bar.time as UTCTimestamp,
          value: bar.volume,
          color: bar.close >= bar.open ? "rgba(16,185,129,0.4)" : "rgba(239,68,68,0.4)",
        })),
      );
    }

    chart.timeScale().fitContent();

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [bars, interval, mode, showMa5, showMa20, showMa60, showVolume]);

  if (!bars.length) {
    return (
      <div className="flex h-[360px] items-center justify-center text-sm text-slate-400">
        这段时间没有可画的行情点。
      </div>
    );
  }

  return <div ref={hostRef} className="h-[240px] w-full md:h-[520px]" />;
}
