"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GrowthChart } from "./GrowthChart";
import { formatDate, formatPct, formatUsd, runBacktest } from "@/lib/backtest";
import { ETF_UNIVERSE } from "@/lib/etf-holdings";
import { runFire } from "@/lib/fire";
import { t } from "@/lib/i18n";
import { analyzeOverlap } from "@/lib/overlap";
import { drawShareCard, shareSnippet, type ShareModel } from "@/lib/share-card";
import { POPULAR_TICKERS, normalizeTicker } from "@/lib/tickers";
import type { BacktestResult, BenchmarkKind, HistoryPayload, Lang, Mode, RangeKey } from "@/lib/types";

type Tab = "time" | "etf" | "fire" | "share";

const STOCK_DESK = "https://stock-desk-aba4.apps.grok.bot";

async function fetchHistory(symbol: string, range: RangeKey): Promise<HistoryPayload> {
  const res = await fetch(`/api/history?symbol=${encodeURIComponent(symbol)}&range=${range}`);
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || "FETCH_FAILED");
    throw err;
  }
  return data as HistoryPayload;
}

export function StockTimeApp() {
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<Tab>("time");
  const copy = t(lang);

  useEffect(() => {
    const saved = window.localStorage.getItem("stocktime-lang");
    if (saved === "zh" || saved === "en") setLang(saved);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("stocktime-lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  const [symbol, setSymbol] = useState("NVDA");
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<Mode>("dca");
  const [amount, setAmount] = useState(500);
  const [range, setRange] = useState<RangeKey>("5y");
  const [benchmark, setBenchmark] = useState<BenchmarkKind>("spy");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPayload | null>(null);
  const [result, setResult] = useState<BacktestResult | null>(null);

  const [etfs, setEtfs] = useState<string[]>(["VOO", "QQQ"]);
  const overlap = useMemo(() => {
    try {
      return analyzeOverlap(etfs);
    } catch {
      return null;
    }
  }, [etfs]);

  const [monthlyIncome, setMonthlyIncome] = useState(2000);
  const [yieldPreset, setYieldPreset] = useState<"schd" | "voo" | "high" | "custom">("schd");
  const [customYield, setCustomYield] = useState(4);
  const [divGrowth, setDivGrowth] = useState(6);
  const [monthlyAdd, setMonthlyAdd] = useState(1500);
  const [startPort, setStartPort] = useState(0);
  const [totalReturn, setTotalReturn] = useState(8);
  const yieldPct = yieldPreset === "schd" ? 3.02 : yieldPreset === "voo" ? 1.13 : yieldPreset === "high" ? 6 : customYield;
  const fire = useMemo(
    () =>
      runFire({
        monthlyIncome,
        yieldPct,
        dividendGrowthPct: divGrowth,
        monthlyContribution: monthlyAdd,
        startingPortfolio: startPort,
        totalReturnPct: totalReturn,
      }),
    [monthlyIncome, yieldPct, divGrowth, monthlyAdd, startPort, totalReturn],
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  async function run(nextSymbol = symbol, ignoreCustom = false) {
    const ticker = normalizeTicker((!ignoreCustom && custom.trim()) || nextSymbol);
    if (!ticker) {
      setError(copy.errorInvalid);
      return;
    }
    setSymbol(ticker);
    setLoading(true);
    setError(null);
    try {
      const asset = await fetchHistory(ticker, range);
      const spy = benchmark === "spy" && ticker !== "SPY" ? await fetchHistory("SPY", range) : asset;
      const computed = runBacktest({
        prices: asset.prices,
        benchPrices: benchmark === "spy" ? spy.prices : null,
        mode,
        amount,
        benchmark,
      });
      setHistory(asset);
      setResult(computed);
    } catch (err) {
      const code = err instanceof Error ? err.message : "FETCH_FAILED";
      setResult(null);
      setHistory(null);
      if (code === "INVALID_TICKER") setError(copy.errorInvalid);
      else if (code === "NO_DATA") setError(copy.errorNoData);
      else if (code === "RATE_LIMIT") setError(copy.errorRate);
      else setError(copy.errorFetch);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void run("NVDA");
    // initial demo run with live data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shareModel: ShareModel | null = result && history
    ? {
        lang,
        symbol: history.symbol,
        name: history.name,
        mode,
        amount,
        yearsLabel: range.replace("y", lang === "zh" ? " 年" : " years"),
        invested: result.invested,
        finalValue: result.finalValue,
        totalReturnPct: result.totalReturnPct,
        cagr: result.cagr,
        cagrLabel: result.cagrLabel,
        benchLabel: benchmark === "spy" ? "SPY" : copy.cash,
        benchFinal: result.benchFinal,
        series: result.series.map((p) => ({ value: p.value, bench: p.bench })),
      }
    : null;

  useEffect(() => {
    if (tab !== "share" || !shareModel || !canvasRef.current) return;
    const draw = async () => {
      await document.fonts.ready;
      if (canvasRef.current && shareModel) drawShareCard(canvasRef.current, shareModel);
    };
    void draw();
  }, [tab, shareModel, lang]);

  function toggleEtf(sym: string) {
    setEtfs((cur) => {
      if (cur.includes(sym)) return cur.filter((s) => s !== sym);
      if (cur.length >= 3) return [...cur.slice(1), sym];
      return [...cur, sym];
    });
  }

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `stocktime-${history?.symbol || "result"}.png`;
    a.click();
  }

  async function copyShare() {
    if (!shareModel) return;
    await navigator.clipboard.writeText(shareSnippet(shareModel));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="mark">ST</div>
          <div>
            <h1>{copy.brand}</h1>
            <p>{copy.brandSub}</p>
          </div>
        </div>
        <div className="lang" role="group" aria-label="Language">
          <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>{copy.langEn}</button>
          <button className={lang === "zh" ? "on" : ""} onClick={() => setLang("zh")}>{copy.langZh}</button>
        </div>
      </header>

      <section className="hero">
        <p>{copy.tagline}</p>
      </section>

      <nav className="tabs" aria-label="Tools">
        <button className={tab === "time" ? "on" : ""} onClick={() => setTab("time")}>{copy.tabTime}</button>
        <button className={tab === "etf" ? "on" : ""} onClick={() => setTab("etf")}>{copy.tabEtf}</button>
        <button className={tab === "fire" ? "on" : ""} onClick={() => setTab("fire")}>{copy.tabFire}</button>
        <button className={tab === "share" ? "on" : ""} onClick={() => setTab("share")}>{copy.tabShare}</button>
      </nav>

      {tab === "time" && (
        <div className="layout">
          <aside className="panel">
            <h2>{copy.tabTime}</h2>
            <div className="field">
              <span className="label">{copy.ticker}</span>
              <div className="chips">
                {POPULAR_TICKERS.map((tk) => (
                  <button
                    key={tk}
                    className={symbol === tk && !custom ? "on" : ""}
                    onClick={() => {
                      setCustom("");
                      setSymbol(tk);
                      void run(tk, true);
                    }}
                  >
                    {tk}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="custom">{copy.customTicker}</label>
              <input id="custom" value={custom} onChange={(e) => setCustom(e.target.value.toUpperCase())} placeholder="AMD" />
            </div>
            <div className="field">
              <span className="label">{copy.mode}</span>
              <div className="seg">
                <button className={mode === "dca" ? "on" : ""} onClick={() => { setMode("dca"); setAmount(500); }}>{copy.dca}</button>
                <button className={mode === "lump" ? "on" : ""} onClick={() => { setMode("lump"); setAmount(10000); }}>{copy.lump}</button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="amount">{mode === "dca" ? copy.amountDca : copy.amountLump}</label>
              <input id="amount" type="number" min={1} max={10000000} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
            </div>
            <div className="field">
              <span className="label">{copy.timeframe}</span>
              <div className="seg">
                {(["1y", "3y", "5y", "10y"] as RangeKey[]).map((r) => (
                  <button key={r} className={range === r ? "on" : ""} onClick={() => setRange(r)}>
                    {r.replace("y", "")}{copy.yearsShort}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="label">{copy.benchmark}</span>
              <div className="seg">
                <button className={benchmark === "spy" ? "on" : ""} onClick={() => setBenchmark("spy")}>{copy.spy}</button>
                <button className={benchmark === "cash" ? "on" : ""} onClick={() => setBenchmark("cash")}>{copy.cash}</button>
              </div>
            </div>
            <button className="primary" disabled={loading || amount <= 0} onClick={() => void run()}>
              {loading ? copy.running : copy.run}
            </button>
            <p className="hint">{copy.sourceNote}</p>
          </aside>

          <section className="panel">
            {result && history ? (
              <>
                <h2>{history.name} · {history.symbol}</h2>
                <div className="metrics">
                  <div className="metric"><span>{copy.invested}</span><strong>{formatUsd(result.invested, lang)}</strong></div>
                  <div className="metric"><span>{copy.finalValue}</span><strong>{formatUsd(result.finalValue, lang)}</strong></div>
                  <div className="metric">
                    <span>{copy.totalReturn}</span>
                    <strong className={result.totalReturn >= 0 ? "up" : "down"}>
                      {formatUsd(result.totalReturn, lang)} · {formatPct(result.totalReturnPct)}
                    </strong>
                  </div>
                  <div className="metric">
                    <span>{result.cagrLabel === "irr" ? copy.irr : copy.cagr}</span>
                    <strong className={(result.cagr ?? 0) >= 0 ? "up" : "down"}>{formatPct(result.cagr)}</strong>
                  </div>
                  <div className="metric"><span>{copy.maxDd}</span><strong className="down">{formatPct(result.maxDrawdown)}</strong></div>
                  <div className="metric">
                    <span>{copy.vsBench}</span>
                    <strong>{formatUsd(result.benchFinal, lang)} · {formatPct(result.benchReturnPct)}</strong>
                  </div>
                </div>
                <h3>{copy.chartTitle}</h3>
                <GrowthChart series={result.series} lang={lang} />
                <p className="hint">
                  {copy.windowNote}: {formatDate(result.start, lang)} – {formatDate(result.end, lang)} · {copy.contributions}: {result.contributions} · {history.source}
                  {history.cached ? ` · ${copy.cached}` : ""}
                </p>
              </>
            ) : (
              error ? <p className="error">{error}</p> : <p className="note">{loading ? copy.running : copy.sourceNote}</p>
            )}
          </section>
        </div>
      )}

      {tab === "etf" && (
        <div className="layout">
          <aside className="panel">
            <h2>{copy.pickEtfs}</h2>
            <div className="chips">
              {ETF_UNIVERSE.map((fund) => (
                <button key={fund.symbol} className={etfs.includes(fund.symbol) ? "on" : ""} onClick={() => toggleEtf(fund.symbol)}>
                  {fund.symbol}
                </button>
              ))}
            </div>
            <p className="hint">{copy.overlapHint}</p>
            {overlap?.funds.map((fund) => (
              <p className="note" key={fund.symbol}>
                <strong>{fund.symbol}</strong> · {lang === "zh" ? fund.nameZh : fund.name}
                <br />
                {copy.asOf} {fund.asOf} · {copy.source}: {lang === "zh" ? fund.sourceZh : fund.source}
                <br />
                {copy.coverage}: {overlap.coverage[fund.symbol].toFixed(1)}%
              </p>
            ))}
          </aside>
          <section className="panel">
            <h2>{copy.overlapTitle}</h2>
            {overlap ? (
              <>
                <div className="metrics">
                  {overlap.pairs.map((pair) => (
                    <div className="metric" key={`${pair.a}-${pair.b}`}>
                      <span>{copy.pairOverlap}: {pair.a} ∩ {pair.b}</span>
                      <strong>{pair.overlapPct.toFixed(1)}%</strong>
                    </div>
                  ))}
                  <div className="metric">
                    <span>{copy.basketOverlap}</span>
                    <strong>{overlap.basketOverlapPct.toFixed(1)}%</strong>
                  </div>
                </div>
                <p className="note">{copy[overlap.tipKey === "clone" ? "tipClone" : overlap.tipKey === "heavy" ? "tipHeavy" : overlap.tipKey === "moderate" ? "tipModerate" : "tipDistinct"]}</p>
                <p className="hint">{copy.overlapCaveat}</p>
                <h3>{copy.sharedNames}</h3>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{copy.ticker}</th>
                      {overlap.funds.map((f) => <th key={f.symbol}>{f.symbol}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {overlap.shared.map((row) => (
                      <tr key={row.ticker}>
                        <td>{lang === "zh" ? row.nameZh : row.name} <span className="note">{row.ticker}</span></td>
                        {overlap.funds.map((f) => (
                          <td key={f.symbol}>{row.weights[f.symbol] ? `${row.weights[f.symbol].toFixed(2)}%` : "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <p className="note">{copy.pickEtfs}</p>
            )}
          </section>
        </div>
      )}

      {tab === "fire" && (
        <div className="layout">
          <aside className="panel">
            <h2>{copy.tabFire}</h2>
            <div className="field">
              <label htmlFor="income">{copy.monthlyIncome}</label>
              <input id="income" type="number" min={1} value={monthlyIncome} onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)} />
            </div>
            <div className="field">
              <span className="label">{copy.yield}</span>
              <div className="seg">
                <button className={yieldPreset === "schd" ? "on" : ""} onClick={() => setYieldPreset("schd")}>{copy.yieldSchd}</button>
                <button className={yieldPreset === "voo" ? "on" : ""} onClick={() => setYieldPreset("voo")}>{copy.yieldVoo}</button>
                <button className={yieldPreset === "high" ? "on" : ""} onClick={() => setYieldPreset("high")}>{copy.yieldHigh}</button>
                <button className={yieldPreset === "custom" ? "on" : ""} onClick={() => setYieldPreset("custom")}>{copy.yieldCustom}</button>
              </div>
            </div>
            {yieldPreset === "custom" && (
              <div className="field">
                <label htmlFor="cy">{copy.customYield}</label>
                <input id="cy" type="number" min={0.1} step={0.1} value={customYield} onChange={(e) => setCustomYield(Number(e.target.value) || 0.1)} />
              </div>
            )}
            <div className="field">
              <label htmlFor="dg">{copy.divGrowth} (%)</label>
              <input id="dg" type="number" step={0.1} value={divGrowth} onChange={(e) => setDivGrowth(Number(e.target.value) || 0)} />
            </div>
            <div className="field">
              <label htmlFor="ma">{copy.monthlyAdd}</label>
              <input id="ma" type="number" min={0} value={monthlyAdd} onChange={(e) => setMonthlyAdd(Number(e.target.value) || 0)} />
            </div>
            <div className="field">
              <label htmlFor="sp">{copy.startPort}</label>
              <input id="sp" type="number" min={0} value={startPort} onChange={(e) => setStartPort(Number(e.target.value) || 0)} />
            </div>
            <div className="field">
              <label htmlFor="tr">{copy.totalReturnAssump} (%)</label>
              <input id="tr" type="number" step={0.1} value={totalReturn} onChange={(e) => setTotalReturn(Number(e.target.value) || 0)} />
            </div>
            <p className="hint">{copy.yieldAsOf}</p>
          </aside>
          <section className="panel">
            <div className="metrics">
              <div className="metric"><span>{copy.required}</span><strong>{formatUsd(fire.requiredPortfolio, lang)}</strong></div>
              <div className="metric"><span>{copy.yearsGoal}</span><strong>{fire.yearsToGoal === null ? copy.notReached : fire.yearsToGoal}</strong></div>
              <div className="metric"><span>{copy.income}</span><strong>{formatUsd(monthlyIncome * 12, lang)}</strong></div>
            </div>
            <h3>{copy.incomeCurve}</h3>
            <div className="chart-wrap">
              <FireChart path={fire.path} required={fire.requiredPortfolio} />
            </div>
            <div className="legend">
              <span><i style={{ background: "#3ecf8e" }} />{copy.fireLegendPort}</span>
              <span><i style={{ background: "#7aa2ff" }} />{copy.fireLegendIncome}</span>
              <span><i style={{ background: "#d4a054" }} />{copy.fireLegendGoal}</span>
            </div>
            <table className="table">
              <thead>
                <tr><th>{copy.year}</th><th>{copy.portfolio}</th><th>{copy.income}</th></tr>
              </thead>
              <tbody>
                {fire.path.filter((_, i) => i % Math.max(1, Math.ceil(fire.path.length / 12)) === 0 || i === fire.path.length - 1).map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td>{formatUsd(row.portfolio, lang)}</td>
                    <td>{formatUsd(row.annualIncome, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">{copy.fireNote}</p>
          </section>
        </div>
      )}

      {tab === "share" && (
        <section className="panel">
          <h2>{copy.shareTitle}</h2>
          <p className="note">{copy.shareLead}</p>
          {shareModel ? (
            <div className="share-grid" style={{ marginTop: 14 }}>
              <div className="preview-frame">
                <canvas ref={canvasRef} />
              </div>
              <div className="share-actions">
                <button className="primary" onClick={downloadPng}>{copy.downloadPng}</button>
                <button className="ghost" onClick={() => void copyShare()}>{copied ? copy.copied : copy.copySnippet}</button>
                <p className="hint">{shareSnippet(shareModel)}</p>
              </div>
            </div>
          ) : (
            <p className="note">{copy.needResult}</p>
          )}
        </section>
      )}

      <div className="promo">
        <span>{copy.promo}</span>
        <a href={STOCK_DESK} target="_blank" rel="noopener noreferrer">{copy.promoCta}</a>
      </div>

      <footer className="footer">
        <p>{copy.disclaimer}</p>
        <p>{copy.footer}</p>
      </footer>
    </div>
  );
}

function FireChart({ path, required }: { path: { year: number; portfolio: number; annualIncome: number }[]; required: number }) {
  const w = 800;
  const h = 320;
  const pad = 24;
  const max = Math.max(...path.map((p) => p.portfolio), required, 1);
  const x = (i: number) => pad + (i / Math.max(path.length - 1, 1)) * (w - pad * 2);
  const y = (v: number) => h - pad - (v / max) * (h - pad * 2);
  const line = path.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.portfolio)}`).join(" ");
  const incomeMax = Math.max(...path.map((p) => p.annualIncome), 1);
  const income = path.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${h - pad - (p.annualIncome / incomeMax) * (h - pad * 2)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%">
      <line x1={pad} x2={w - pad} y1={y(required)} y2={y(required)} stroke="#f0c98a" strokeWidth="2.5" strokeDasharray="6 5" />
      <path d={line} fill="none" stroke="#3ecf8e" strokeWidth="3" />
      <path d={income} fill="none" stroke="#7aa2ff" strokeWidth="2" />
    </svg>
  );
}
