"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AuditResponse, AuditSuccess, FindingStatus } from "@/lib/types";

type Lang = "en" | "zh";

const COPY = {
  en: {
    brandSub: "AI Search Visibility Auditor",
    kicker: "GEO / AI SEO",
    title: "See if AI search can actually find your site.",
    lead: "Paste a public URL. GeoCheck fetches the live robots.txt, llms.txt, HTML, JSON-LD, and sitemap, then scores GEO readiness from 0–100 with evidence.",
    placeholder: "https://stripe.com",
    run: "Run live audit",
    running: "Inspecting live site…",
    demos: "Try a demo",
    hint: "Only public http(s) sites. Private and local addresses are blocked. Results come from the real files, never mock scores.",
    how1t: "3-second live audit",
    how1d: "Server-side checks for GPTBot, ClaudeBot, PerplexityBot, llms.txt, meta tags, SSR text, and sitemap.xml.",
    how2t: "1-click fix pack",
    how2d: "Download tailored llms.txt, robots.txt, and JSON-LD generated from the site’s real title, description, and headings.",
    how3t: "Shareable score card",
    how3d: "Export a high-DPI PNG with the domain, score, and category badges for X, Product Hunt, DEV, or Xiaohongshu.",
    score: "GEO Readiness Score",
    cached: "Served from a short cache",
    live: "Live fetch",
    findings: "Evidence from the live site",
    fixes: "1-click fix pack",
    copy: "Copy",
    download: "Download",
    copied: "Copied",
    share: "Shareable score card",
    makeCard: "Generate PNG card",
    downloadCard: "Download PNG",
    footer: "Real fetches · SSRF-safe · No login",
    sister: "Sister app: Stock Desk",
    pass: "PASS",
    warn: "WARN",
    fail: "FAIL",
  },
  zh: {
    brandSub: "AI 搜索可见度体检站",
    kicker: "GEO / AI SEO",
    title: "看看 AI 搜索到底能不能找到你的网站。",
    lead: "粘贴公开网址。GeoCheck 会实时抓取 robots.txt、llms.txt、HTML、JSON-LD 和站点地图，并依据真实证据给出 0–100 的 GEO 就绪分。",
    placeholder: "https://stripe.com",
    run: "开始实时体检",
    running: "正在检查线上站点…",
    demos: "一键试用",
    hint: "仅支持公开 http(s) 网站。内网和本机地址会被拦截。分数来自真实文件，不会使用模拟结果。",
    how1t: "三秒实时体检",
    how1d: "服务端检查 GPTBot、ClaudeBot、PerplexityBot、llms.txt、Meta 标签、服务端正文和 sitemap.xml。",
    how2t: "一键修复代码包",
    how2d: "根据站点真实标题、摘要和标题层级，生成可直接粘贴的 llms.txt、robots.txt 和 JSON-LD。",
    how3t: "体检战绩图",
    how3d: "导出高清 PNG，包含域名、分数和分类徽章，方便发到 X、Product Hunt、DEV 或小红书。",
    score: "GEO 就绪分",
    cached: "来自短时缓存",
    live: "实时抓取",
    findings: "线上证据",
    fixes: "一键修复代码包",
    copy: "复制",
    download: "下载",
    copied: "已复制",
    share: "一键生成体检战绩图",
    makeCard: "生成 PNG 战绩图",
    downloadCard: "下载 PNG",
    footer: "真实抓取 · 防 SSRF · 无需登录",
    sister: "姊妹应用：Stock Desk",
    pass: "通过",
    warn: "警告",
    fail: "失败",
  },
} as const;

const DEMOS = [
  { label: "Stock Desk", url: "https://stock-desk-aba4.apps.grok.bot" },
  { label: "Stripe", url: "https://stripe.com" },
  { label: "Wikipedia", url: "https://www.wikipedia.org" },
];

function statusLabel(lang: Lang, status: FindingStatus) {
  return COPY[lang][status];
}

async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}

function downloadText(filename: string, text: string, type = "text/plain") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function drawCard(canvas: HTMLCanvasElement, result: AuditSuccess, lang: Lang) {
  const dpr = 2;
  const w = 1200;
  const h = 630;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#07090d";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(62,224,197,0.12)";
  ctx.beginPath();
  ctx.arc(160, 80, 180, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#3ee0c5";
  ctx.font = '600 22px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText("GeoCheck", 56, 64);
  ctx.fillStyle = "#93a4b8";
  ctx.font = '400 16px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(lang === "zh" ? "AI 搜索可见度体检" : "AI Search Visibility Audit", 170, 64);

  ctx.fillStyle = "#e8eef6";
  ctx.font = '700 42px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(result.domain, 56, 150);

  ctx.fillStyle = "#3ee0c5";
  ctx.font = '700 120px "SF Mono", Consolas, ui-monospace, monospace';
  ctx.fillText(String(result.score), 56, 300);
  ctx.fillStyle = "#93a4b8";
  ctx.font = '600 28px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText("/ 100", 56 + String(result.score).length * 72, 292);
  ctx.font = '400 20px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(lang === "zh" ? "GEO 就绪分" : "GEO Readiness Score", 56, 340);

  result.categories.forEach((cat, i) => {
    const x = 56 + (i % 2) * 280;
    const y = 400 + Math.floor(i / 2) * 78;
    ctx.fillStyle = "#101722";
    ctx.strokeStyle = "rgba(148,176,204,0.2)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, 260, 64, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#93a4b8";
    ctx.font = '400 14px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(cat.name[lang], x + 16, y + 26);
    ctx.fillStyle = "#e8eef6";
    ctx.font = '600 22px "SF Mono", Consolas, ui-monospace, monospace';
    ctx.fillText(`${cat.score}/${cat.max}`, x + 16, y + 50);
  });

  ctx.fillStyle = "#93a4b8";
  ctx.font = '400 14px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(lang === "zh" ? "真实抓取 · 非模拟分数" : "Live fetch · not a mock score", 760, 590);
}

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

export function Auditor() {
  const [lang, setLang] = useState<Lang>("en");
  const [url, setUrl] = useState("https://stock-desk-aba4.apps.grok.bot");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AuditSuccess | null>(null);
  const [copied, setCopied] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = COPY[lang];

  useEffect(() => {
    const saved = localStorage.getItem("geocheck-lang");
    if (saved === "zh" || saved === "en") setLang(saved);
  }, []);

  useEffect(() => {
    localStorage.setItem("geocheck-lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  useEffect(() => {
    if (result && canvasRef.current) drawCard(canvasRef.current, result, lang);
  }, [result, lang]);

  const counts = useMemo(() => {
    const findings = result?.categories.flatMap((c) => c.findings) ?? [];
    return {
      pass: findings.filter((f) => f.status === "pass").length,
      warn: findings.filter((f) => f.status === "warn").length,
      fail: findings.filter((f) => f.status === "fail").length,
    };
  }, [result]);

  async function audit(target = url) {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data = (await res.json()) as AuditResponse;
      if (!data.ok) {
        setError(data.message[lang]);
        return;
      }
      setResult(data);
    } catch {
      setError(lang === "zh" ? "体检请求失败，请重试。" : "The audit request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function onCopy(id: string, text: string) {
    await copyText(text);
    setCopied(id);
    setTimeout(() => setCopied(""), 1200);
  }

  function downloadCard() {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `geocheck-${result.domain}-${result.score}.png`;
      a.click();
      URL.revokeObjectURL(href);
    }, "image/png");
  }

  return (
    <>
      <div className="wrap">
        <header className="topbar">
          <a className="brand" href="/">
            <div className="mark">G</div>
            <div>
              <strong>GeoCheck</strong>
              <span>{t.brandSub}</span>
            </div>
          </a>
          <div className="lang" role="group" aria-label="Language">
            <button className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>
              EN
            </button>
            <button className={lang === "zh" ? "active" : ""} onClick={() => setLang("zh")}>
              中文
            </button>
          </div>
        </header>

        <section className="hero">
          <div className="kicker">{t.kicker}</div>
          <h1>{t.title}</h1>
          <p>{t.lead}</p>
        </section>

        <section className="panel audit-box">
          <form
            className="audit-form"
            onSubmit={(e) => {
              e.preventDefault();
              void audit();
            }}
          >
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t.placeholder}
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Website URL"
            />
            <button type="submit" disabled={loading}>
              {loading ? t.running : t.run}
            </button>
          </form>
          <div className="demos">
            <span className="hint">{t.demos}</span>
            {DEMOS.map((d) => (
              <button
                key={d.url}
                type="button"
                onClick={() => {
                  setUrl(d.url);
                  void audit(d.url);
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="hint">{t.hint}</p>
          {loading ? <p className="status">{t.running}</p> : null}
          {error ? <p className="error">{error}</p> : null}
        </section>

        {!result ? (
          <section className="how">
            <article className="panel">
              <h2>{t.how1t}</h2>
              <p>{t.how1d}</p>
            </article>
            <article className="panel">
              <h2>{t.how2t}</h2>
              <p>{t.how2d}</p>
            </article>
            <article className="panel">
              <h2>{t.how3t}</h2>
              <p>{t.how3d}</p>
            </article>
          </section>
        ) : (
          <section className="results">
            <div className="score-row">
              <article className="panel score-card">
                <div className="hint">{t.score}</div>
                <div className="score-num">
                  {result.score}
                  <small>/100</small>
                </div>
                <div className="bar">
                  <span style={{ width: `${result.score}%` }} />
                </div>
                <div className="score-meta">
                  {result.domain} · {result.elapsedMs}ms · {result.cached ? t.cached : t.live}
                  <br />
                  {t.pass} {counts.pass} · {t.warn} {counts.warn} · {t.fail} {counts.fail}
                </div>
              </article>
              <article className="panel cats">
                <div className="cat-grid">
                  {result.categories.map((cat) => (
                    <div className="cat" key={cat.id}>
                      <header>
                        <span>{cat.name[lang]}</span>
                        <strong>
                          {cat.score}/{cat.max}
                        </strong>
                      </header>
                      <div className="bar">
                        <span style={{ width: `${(cat.score / cat.max) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </div>

            <article className="panel findings">
              <h2>{t.findings}</h2>
              {result.categories.map((cat) => (
                <div key={cat.id}>
                  <h3>{cat.name[lang]}</h3>
                  {cat.findings.map((f) => (
                    <div className="finding" key={f.id}>
                      <div className={`badge ${f.status}`}>{statusLabel(lang, f.status)}</div>
                      <div>
                        <h3>{f.title[lang]}</h3>
                        <p>{f.detail[lang]}</p>
                        {f.evidence ? <div className="evidence">{f.evidence}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </article>

            <article className="panel fixes">
              <h2>{t.fixes}</h2>
              <div className="fix-grid">
                {(
                  [
                    ["llms", "llms.txt", result.fixes.llmsTxt, "llms.txt"],
                    ["robots", "robots.txt", result.fixes.robotsTxt, "robots.txt"],
                    ["jsonld", "JSON-LD", result.fixes.jsonLd, "schema-jsonld.html"],
                  ] as const
                ).map(([id, title, text, filename]) => (
                  <div className="fix" key={id}>
                    <header>
                      <strong>{title}</strong>
                      <div className="actions">
                        <button className="ghost" type="button" onClick={() => void onCopy(id, text)}>
                          {copied === id ? t.copied : t.copy}
                        </button>
                        <button className="ghost" type="button" onClick={() => downloadText(filename, text)}>
                          {t.download}
                        </button>
                      </div>
                    </header>
                    <pre>{text}</pre>
                  </div>
                ))}
              </div>
            </article>

            <article className="panel share">
              <h2>{t.share}</h2>
              <div className="share-row">
                <canvas ref={canvasRef} aria-label="GEO score card" />
                <button className="primary" type="button" onClick={downloadCard}>
                  {t.downloadCard}
                </button>
              </div>
            </article>
          </section>
        )}

        <footer>
          <span>
            GeoCheck · {t.footer}
          </span>
          <a href="https://stock-desk-aba4.apps.grok.bot" rel="noreferrer">
            {t.sister}
          </a>
        </footer>
      </div>
    </>
  );
}
