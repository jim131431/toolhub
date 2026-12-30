import { FetchError, originOf, safeFetch, normalizePublicUrl } from "./ssrf";
import { AI_BOTS, extractSitemaps, isBotAllowed, looksLikeRobots } from "./robots";
import { looksLikeHtml, parseHtml, usefulSchemaTypes } from "./html";
import { buildFixPack } from "./fixes";
import type { AuditFailure, AuditSuccess, CategoryResult, Finding, FindingStatus } from "./types";

const CACHE_TTL_MS = 90_000;
const cache = new Map<string, { expires: number; value: AuditSuccess }>();

function finding(
  id: string,
  status: FindingStatus,
  titleEn: string,
  titleZh: string,
  detailEn: string,
  detailZh: string,
  evidence?: string,
): Finding {
  return {
    id,
    status,
    title: { en: titleEn, zh: titleZh },
    detail: { en: detailEn, zh: detailZh },
    evidence,
  };
}

function looksLikeXmlSitemap(body: string): { ok: boolean; urls: number; kind: string } {
  const trimmed = body.trim();
  if (!trimmed) return { ok: false, urls: 0, kind: "empty" };
  const isIndex = /<sitemapindex[\s>]/i.test(trimmed);
  const isUrlset = /<urlset[\s>]/i.test(trimmed);
  const urls = (trimmed.match(/<loc[\s>]/gi) || []).length;
  if ((isIndex || isUrlset) && urls > 0) {
    return { ok: true, urls, kind: isIndex ? "sitemapindex" : "urlset" };
  }
  return { ok: false, urls, kind: "invalid" };
}

function looksLikeLlms(body: string, contentType: string): boolean {
  if (!body.trim()) return false;
  if (/html/i.test(contentType) && /<html/i.test(body)) return false;
  if (/<html[\s>]/i.test(body.slice(0, 400))) return false;
  return true;
}

async function fetchOptional(url: string, accept: string) {
  try {
    return await safeFetch(url, accept);
  } catch (err) {
    if (err instanceof FetchError) return { error: err };
    return { error: new FetchError("unreachable", "network") };
  }
}

function fail(code: AuditFailure["code"], en: string, zh: string): AuditFailure {
  return { ok: false, code, message: { en, zh } };
}

export async function runAudit(rawUrl: string): Promise<AuditSuccess | AuditFailure> {
  const started = Date.now();
  let pageUrl: URL;
  try {
    pageUrl = normalizePublicUrl(rawUrl);
  } catch (err) {
    if (err instanceof FetchError && err.code === "blocked_target") {
      return fail(
        "blocked_target",
        "That address is not a public website. Private, local, and internal hosts are blocked.",
        "该地址不是公开网站。内网、本机和内部主机已被拦截。",
      );
    }
    return fail(
      "invalid_url",
      "Enter a valid public http(s) URL, for example https://stripe.com",
      "请输入有效的公开 http(s) 网址，例如 https://stripe.com",
    );
  }

  const cacheKey = pageUrl.toString();
  const hit = cache.get(cacheKey);
  if (hit && hit.expires > Date.now()) {
    return { ...hit.value, cached: true, elapsedMs: Date.now() - started };
  }

  let homepage;
  try {
    homepage = await safeFetch(pageUrl.toString(), "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8");
  } catch (err) {
    if (err instanceof FetchError) {
      if (err.code === "timeout") {
        return fail("timeout", "The site took longer than 8 seconds to respond.", "该网站超过 8 秒仍未响应。");
      }
      if (err.code === "blocked_target") {
        return fail(
          "blocked_target",
          "That address resolved to a private or blocked network and was refused.",
          "该地址解析到了内网或被拦截的网络，请求已拒绝。",
        );
      }
      if (err.code === "too_large") {
        return fail("too_large", "The homepage is too large to inspect safely.", "首页体积过大，无法安全检查。");
      }
      return fail(
        "unreachable",
        "Could not reach that website. Check the URL and try again.",
        "无法访问该网站。请检查网址后重试。",
      );
    }
    return fail("unreachable", "Could not reach that website.", "无法访问该网站。");
  }

  if (homepage.status === 401 || homepage.status === 403 || homepage.status === 429) {
    return fail(
      "blocked_crawler",
      `The site blocked this auditor (HTTP ${homepage.status}). Try another public URL.`,
      `该网站拦截了本次检查（HTTP ${homepage.status}）。请换一个公开网址。`,
    );
  }
  if (homepage.status >= 400) {
    return fail(
      "unreachable",
      `The homepage returned HTTP ${homepage.status}.`,
      `首页返回了 HTTP ${homepage.status}。`,
    );
  }
  if (!looksLikeHtml(homepage.body, homepage.contentType)) {
    return fail(
      "unreachable",
      "The URL did not return an HTML page that can be audited.",
      "该网址没有返回可体检的 HTML 页面。",
    );
  }

  const finalPage = new URL(homepage.finalUrl);
  const origin = originOf(finalPage);
  const domain = finalPage.hostname;
  const extracted = parseHtml(homepage.body, homepage.finalUrl);

  const [robotsRes, llmsRes, sitemapRes] = await Promise.all([
    fetchOptional(`${origin}/robots.txt`, "text/plain,*/*;q=0.8"),
    fetchOptional(`${origin}/llms.txt`, "text/plain,*/*;q=0.8"),
    fetchOptional(`${origin}/sitemap.xml`, "application/xml,text/xml,*/*;q=0.8"),
  ]);

  const categories: CategoryResult[] = [];

  // --- AI crawlers / robots.txt (24) ---
  const crawlerFindings: Finding[] = [];
  let crawlerScore = 0;
  const robotsOk =
    !("error" in robotsRes) &&
    robotsRes.status >= 200 &&
    robotsRes.status < 300 &&
    looksLikeRobots(robotsRes.body, robotsRes.contentType);

  if ("error" in robotsRes) {
    crawlerFindings.push(
      finding(
        "robots-fetch",
        "fail",
        "robots.txt could not be fetched",
        "无法获取 robots.txt",
        robotsRes.error.code === "timeout" ? "The request timed out." : "The file was unreachable.",
        robotsRes.error.code === "timeout" ? "请求超时。" : "文件无法访问。",
      ),
    );
  } else if (!robotsOk) {
    crawlerFindings.push(
      finding(
        "robots-missing",
        "warn",
        "No usable robots.txt",
        "没有可用的 robots.txt",
        `HTTP ${robotsRes.status}. Crawlers will fall back to default allow, but AI bots get no explicit welcome.`,
        `HTTP ${robotsRes.status}。爬虫会按默认允许处理，但 AI 机器人看不到明确放行规则。`,
        `${origin}/robots.txt`,
      ),
    );
    crawlerScore += 3;
  } else {
    crawlerScore += 6;
    crawlerFindings.push(
      finding(
        "robots-present",
        "pass",
        "robots.txt is reachable",
        "robots.txt 可访问",
        "The file was fetched and parsed from the live site.",
        "已从线上站点获取并解析该文件。",
        `${origin}/robots.txt · ${robotsRes.body.length} bytes`,
      ),
    );
  }

  const robotsText = robotsOk && !("error" in robotsRes) ? robotsRes.body : "";
  for (const bot of AI_BOTS) {
    if (!robotsOk) {
      crawlerScore += 2;
      crawlerFindings.push(
        finding(
          `bot-${bot}`,
          "warn",
          `${bot} has no explicit rule`,
          `${bot} 没有明确规则`,
          "Without robots.txt, access is assumed allowed, but AI search crawlers prefer a clear Allow.",
          "没有 robots.txt 时默认视为允许，但 AI 搜索爬虫更希望看到明确的 Allow。",
        ),
      );
      continue;
    }
    const allowed = isBotAllowed(robotsText, bot, "/");
    if (allowed) {
      crawlerScore += 3;
      crawlerFindings.push(
        finding(
          `bot-${bot}`,
          "pass",
          `${bot} is allowed`,
          `${bot} 已被允许`,
          "The live robots.txt does not block this crawler from the homepage.",
          "线上 robots.txt 未阻止该爬虫访问首页。",
        ),
      );
    } else {
      crawlerFindings.push(
        finding(
          `bot-${bot}`,
          "fail",
          `${bot} is blocked`,
          `${bot} 被拦截`,
          "robots.txt disallows this AI crawler on /. AI answers may omit the site.",
          "robots.txt 禁止该 AI 爬虫访问 /。AI 回答可能因此忽略本站。",
        ),
      );
    }
  }

  categories.push({
    id: "crawlers",
    name: { en: "AI crawler access", zh: "AI 爬虫访问" },
    score: crawlerScore,
    max: 24,
    findings: crawlerFindings,
  });

  // --- llms.txt (16) ---
  const llmsFindings: Finding[] = [];
  let llmsScore = 0;
  if ("error" in llmsRes) {
    llmsFindings.push(
      finding(
        "llms-fetch",
        "fail",
        "/llms.txt could not be fetched",
        "无法获取 /llms.txt",
        "The request failed or timed out.",
        "请求失败或超时。",
        `${origin}/llms.txt`,
      ),
    );
  } else if (llmsRes.status < 200 || llmsRes.status >= 300 || !looksLikeLlms(llmsRes.body, llmsRes.contentType)) {
    llmsFindings.push(
      finding(
        "llms-missing",
        "fail",
        "/llms.txt is missing or empty",
        "/llms.txt 缺失或为空",
        `HTTP ${llmsRes.status}. AI systems use llms.txt as a short site brief.`,
        `HTTP ${llmsRes.status}。AI 系统会把 llms.txt 当作网站简介。`,
        `${origin}/llms.txt`,
      ),
    );
  } else {
    llmsScore += 8;
    llmsFindings.push(
      finding(
        "llms-present",
        "pass",
        "/llms.txt exists",
        "/llms.txt 存在",
        "The file returned a successful response.",
        "该文件返回了成功响应。",
        `${origin}/llms.txt · HTTP ${llmsRes.status}`,
      ),
    );
    const text = llmsRes.body.trim();
    if (text.length >= 40) {
      llmsScore += 5;
      llmsFindings.push(
        finding(
          "llms-nonempty",
          "pass",
          "llms.txt is non-empty",
          "llms.txt 内容非空",
          `${text.length} characters of plain text were returned.`,
          `返回了 ${text.length} 个纯文本字符。`,
          text.slice(0, 180),
        ),
      );
    } else {
      llmsFindings.push(
        finding(
          "llms-short",
          "warn",
          "llms.txt is too short",
          "llms.txt 内容过短",
          "The file exists but has almost no usable briefing text.",
          "文件存在，但几乎没有可用的简介文本。",
          text,
        ),
      );
    }
    if (/^#\s+\S+/m.test(text) || /https?:\/\//.test(text)) {
      llmsScore += 3;
      llmsFindings.push(
        finding(
          "llms-structure",
          "pass",
          "llms.txt has headings or links",
          "llms.txt 含标题或链接",
          "Structured briefs are easier for AI systems to cite.",
          "结构化简介更容易被 AI 系统引用。",
        ),
      );
    } else {
      llmsFindings.push(
        finding(
          "llms-structure",
          "warn",
          "llms.txt lacks headings or links",
          "llms.txt 缺少标题或链接",
          "Add a title, summary, and key page links.",
          "建议补充标题、摘要和关键页面链接。",
        ),
      );
    }
  }
  categories.push({
    id: "llms",
    name: { en: "llms.txt brief", zh: "llms.txt 简介" },
    score: llmsScore,
    max: 16,
    findings: llmsFindings,
  });

  // --- HTML & meta (40) ---
  const htmlFindings: Finding[] = [];
  let htmlScore = 0;

  if (extracted.title) {
    const len = extracted.title.length;
    const minLen = /[\u3400-\u9fff]/.test(extracted.title) ? 2 : 8;
    if (len >= minLen && len <= 70) {
      htmlScore += 6;
      htmlFindings.push(
        finding("title", "pass", "Title tag is present", "已设置 title", extracted.title, extracted.title, extracted.title),
      );
    } else {
      htmlScore += 3;
      htmlFindings.push(
        finding(
          "title",
          "warn",
          "Title tag length is unusual",
          "title 长度不太理想",
          `Found ${len} characters. Aim for about 10–70.`,
          `当前 ${len} 个字符，建议大约 10–70。`,
          extracted.title,
        ),
      );
    }
  } else {
    htmlFindings.push(
      finding("title", "fail", "Missing <title>", "缺少 <title>", "AI and search snippets need a clear title.", "AI 与搜索摘要需要清晰标题。"),
    );
  }

  if (extracted.description) {
    const len = extracted.description.length;
    if (len >= 40 && len <= 180) {
      htmlScore += 6;
      htmlFindings.push(
        finding(
          "description",
          "pass",
          "Meta description is present",
          "已设置 meta description",
          extracted.description,
          extracted.description,
          extracted.description,
        ),
      );
    } else {
      htmlScore += 3;
      htmlFindings.push(
        finding(
          "description",
          "warn",
          "Meta description length is unusual",
          "meta description 长度不太理想",
          `Found ${len} characters. Aim for about 40–180.`,
          `当前 ${len} 个字符，建议大约 40–180。`,
          extracted.description,
        ),
      );
    }
  } else {
    htmlFindings.push(
      finding(
        "description",
        "fail",
        "Missing meta description",
        "缺少 meta description",
        "Add a one-sentence summary of the page.",
        "请补充一句页面摘要。",
      ),
    );
  }

  if (extracted.canonical) {
    htmlScore += 4;
    htmlFindings.push(
      finding(
        "canonical",
        "pass",
        "Canonical URL is set",
        "已设置 canonical",
        extracted.canonical,
        extracted.canonical,
        extracted.canonical,
      ),
    );
  } else {
    htmlFindings.push(
      finding(
        "canonical",
        "warn",
        "No canonical URL",
        "未设置 canonical",
        "A canonical link helps AI systems pick the preferred URL.",
        "canonical 有助于 AI 系统选定首选网址。",
      ),
    );
  }

  const ogBits = [extracted.ogTitle, extracted.ogDescription].filter(Boolean).length;
  const hasOgImage = /property=["']og:image["']/i.test(homepage.body);
  if (ogBits === 2 && hasOgImage) {
    htmlScore += 6;
    htmlFindings.push(
      finding("og", "pass", "Open Graph tags are complete", "Open Graph 标签完整", "og:title, og:description, and og:image were found.", "已找到 og:title、og:description 和 og:image。"),
    );
  } else if (ogBits > 0 || hasOgImage) {
    htmlScore += 3;
    htmlFindings.push(
      finding(
        "og",
        "warn",
        "Open Graph tags are incomplete",
        "Open Graph 标签不完整",
        `og:title ${extracted.ogTitle ? "yes" : "no"}, og:description ${extracted.ogDescription ? "yes" : "no"}, og:image ${hasOgImage ? "yes" : "no"}.`,
        `og:title ${extracted.ogTitle ? "有" : "无"}，og:description ${extracted.ogDescription ? "有" : "无"}，og:image ${hasOgImage ? "有" : "无"}。`,
      ),
    );
  } else {
    htmlFindings.push(
      finding("og", "fail", "No Open Graph tags", "缺少 Open Graph 标签", "Add og:title, og:description, and og:image.", "请补充 og:title、og:description 和 og:image。"),
    );
  }

  if (extracted.h1.length === 1) {
    htmlScore += 5;
    htmlFindings.push(
      finding("h1", "pass", "Single H1 heading", "存在唯一 H1", extracted.h1[0], extracted.h1[0], extracted.h1[0]),
    );
  } else if (extracted.h1.length > 1) {
    htmlScore += 3;
    htmlFindings.push(
      finding(
        "h1",
        "warn",
        `${extracted.h1.length} H1 headings found`,
        `发现 ${extracted.h1.length} 个 H1`,
        extracted.h1.slice(0, 3).join(" · "),
        extracted.h1.slice(0, 3).join(" · "),
      ),
    );
  } else {
    htmlFindings.push(
      finding("h1", "fail", "No H1 heading", "缺少 H1", "A visible H1 helps models identify the page topic.", "可见的 H1 有助于模型识别页面主题。"),
    );
  }

  const jsShell = extracted.textChars < 180 && extracted.htmlChars > 1500;
  if (!jsShell && extracted.textChars >= 400 && extracted.textRatio >= 0.015) {
    htmlScore += 7;
    htmlFindings.push(
      finding(
        "ssr",
        "pass",
        "Readable HTML text is present",
        "HTML 含可读正文",
        `${extracted.textChars} characters of visible text (${(extracted.textRatio * 100).toFixed(1)}% of HTML).`,
        `可见正文 ${extracted.textChars} 字（约占 HTML 的 ${(extracted.textRatio * 100).toFixed(1)}%）。`,
      ),
    );
  } else if (!jsShell && extracted.textChars >= 180) {
    htmlScore += 4;
    htmlFindings.push(
      finding(
        "ssr",
        "warn",
        "Limited readable text in HTML",
        "HTML 可读正文偏少",
        `${extracted.textChars} characters of visible text. Server-render the main copy.`,
        `可见正文仅 ${extracted.textChars} 字。建议服务端输出主要内容。`,
      ),
    );
  } else {
    htmlFindings.push(
      finding(
        "ssr",
        "fail",
        "Page looks like an empty JavaScript shell",
        "页面像空白的 JavaScript 壳",
        `${extracted.textChars} characters of visible text in ${extracted.htmlChars} bytes of HTML.`,
        `HTML ${extracted.htmlChars} 字节中仅有 ${extracted.textChars} 字可见正文。`,
      ),
    );
  }

  const useful = usefulSchemaTypes(extracted.jsonLdTypes);
  if (useful.length) {
    htmlScore += 6;
    htmlFindings.push(
      finding(
        "jsonld",
        "pass",
        "JSON-LD structured data found",
        "发现 JSON-LD 结构化数据",
        useful.join(", "),
        useful.join(", "),
        extracted.jsonLdTypes.join(", "),
      ),
    );
  } else if (extracted.jsonLdTypes.length) {
    htmlScore += 2;
    htmlFindings.push(
      finding(
        "jsonld",
        "warn",
        "JSON-LD is present but not a core GEO type",
        "有 JSON-LD，但不是核心 GEO 类型",
        `Found: ${extracted.jsonLdTypes.join(", ")}. Prefer Organization, WebSite, FAQ, or SoftwareApplication.`,
        `发现：${extracted.jsonLdTypes.join(", ")}。建议使用 Organization、WebSite、FAQ 或 SoftwareApplication。`,
      ),
    );
  } else {
    htmlFindings.push(
      finding(
        "jsonld",
        "fail",
        "No JSON-LD structured data",
        "缺少 JSON-LD 结构化数据",
        "Add application/ld+json for WebSite or Organization.",
        "请添加 WebSite 或 Organization 的 application/ld+json。",
      ),
    );
  }

  categories.push({
    id: "html",
    name: { en: "HTML & meta readiness", zh: "HTML 与 Meta 就绪度" },
    score: htmlScore,
    max: 40,
    findings: htmlFindings,
  });

  // --- sitemap (20) ---
  const mapFindings: Finding[] = [];
  let mapScore = 0;
  let sitemapBody = "";
  let sitemapUrl = `${origin}/sitemap.xml`;
  let sitemapStatus = 0;

  if (!("error" in sitemapRes) && sitemapRes.status >= 200 && sitemapRes.status < 300) {
    sitemapBody = sitemapRes.body;
    sitemapStatus = sitemapRes.status;
    sitemapUrl = sitemapRes.finalUrl;
  } else if (robotsOk) {
    const declared = extractSitemaps(robotsText);
    for (const candidate of declared.slice(0, 3)) {
      try {
        const abs = new URL(candidate, origin).toString();
        const extra = await fetchOptional(abs, "application/xml,text/xml,*/*;q=0.8");
        if (!("error" in extra) && extra.status >= 200 && extra.status < 300) {
          sitemapBody = extra.body;
          sitemapStatus = extra.status;
          sitemapUrl = extra.finalUrl;
          break;
        }
      } catch {
        /* ignore bad sitemap URL */
      }
    }
  }

  if (!sitemapBody) {
    const statusLabel =
      "error" in sitemapRes ? sitemapRes.error.code : `HTTP ${sitemapRes.status}`;
    mapFindings.push(
      finding(
        "sitemap-missing",
        "fail",
        "No reachable sitemap",
        "无法访问站点地图",
        `Tried /sitemap.xml (${statusLabel}) and any Sitemap: line in robots.txt.`,
        `已尝试 /sitemap.xml（${statusLabel}）以及 robots.txt 中的 Sitemap 声明。`,
        sitemapUrl,
      ),
    );
  } else {
    mapScore += 10;
    mapFindings.push(
      finding(
        "sitemap-present",
        "pass",
        "Sitemap is reachable",
        "站点地图可访问",
        `HTTP ${sitemapStatus} from ${sitemapUrl}`,
        `从 ${sitemapUrl} 返回 HTTP ${sitemapStatus}`,
        sitemapUrl,
      ),
    );
    const parsed = looksLikeXmlSitemap(sitemapBody);
    if (parsed.ok) {
      mapScore += 10;
      mapFindings.push(
        finding(
          "sitemap-valid",
          "pass",
          "Sitemap XML looks valid",
          "站点地图 XML 有效",
          `${parsed.kind} with ${parsed.urls} <loc> entries.`,
          `${parsed.kind}，含 ${parsed.urls} 个 <loc>。`,
        ),
      );
    } else {
      mapFindings.push(
        finding(
          "sitemap-valid",
          "fail",
          "Sitemap is not valid XML urlset/index",
          "站点地图不是有效的 XML urlset/index",
          "The response was reachable but did not contain a urlset or sitemapindex with loc entries.",
          "文件可访问，但没有带 loc 的 urlset 或 sitemapindex。",
          sitemapBody.slice(0, 160),
        ),
      );
    }
  }

  categories.push({
    id: "sitemap",
    name: { en: "XML sitemap", zh: "XML 站点地图" },
    score: mapScore,
    max: 20,
    findings: mapFindings,
  });

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(categories.reduce((sum, c) => sum + c.score, 0)),
    ),
  );

  const result: AuditSuccess = {
    ok: true,
    url: pageUrl.toString(),
    finalUrl: homepage.finalUrl,
    domain,
    fetchedAt: new Date().toISOString(),
    cached: false,
    elapsedMs: Date.now() - started,
    score,
    categories,
    extracted,
    fixes: buildFixPack({ origin, domain, extracted }),
  };

  cache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, value: result });
  if (cache.size > 200) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return result;
}
