import * as cheerio from "cheerio";
import type { ExtractedSite } from "./types";

const SCHEMA_TYPES = ["Organization", "WebSite", "FAQPage", "SoftwareApplication", "FAQ"];

function collectTypes(node: unknown, out: Set<string>) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectTypes(item, out);
    return;
  }
  if (typeof node !== "object") return;
  const obj = node as Record<string, unknown>;
  const t = obj["@type"];
  if (typeof t === "string") out.add(t);
  if (Array.isArray(t)) {
    for (const item of t) if (typeof item === "string") out.add(item);
  }
  if (obj["@graph"]) collectTypes(obj["@graph"], out);
}

export function parseHtml(html: string, pageUrl: string): ExtractedSite {
  const $ = cheerio.load(html);
  const title = ($("title").first().text() || "").replace(/\s+/g, " ").trim();
  const description = (
    $('meta[name="description"]').attr("content") ||
    $('meta[property="og:description"]').attr("content") ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim();
  const canonical = ($('link[rel="canonical"]').attr("href") || "").trim();
  const ogTitle = ($('meta[property="og:title"]').attr("content") || "").trim();
  const ogDescription = ($('meta[property="og:description"]').attr("content") || "").trim();
  const h1 = $("h1")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .slice(0, 8);
  const h2 = $("h2")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .slice(0, 12);

  const jsonLdTypes = new Set<string>();
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    try {
      collectTypes(JSON.parse(raw), jsonLdTypes);
    } catch {
      jsonLdTypes.add("InvalidJSON");
    }
  });

  $("script, style, noscript, svg, iframe").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  const htmlChars = html.length;
  const textChars = text.length;
  const textRatio = htmlChars > 0 ? textChars / htmlChars : 0;

  let canonicalAbs = canonical;
  if (canonical) {
    try {
      canonicalAbs = new URL(canonical, pageUrl).toString();
    } catch {
      canonicalAbs = canonical;
    }
  }

  return {
    title,
    description,
    canonical: canonicalAbs,
    h1,
    h2,
    ogTitle,
    ogDescription,
    jsonLdTypes: [...jsonLdTypes],
    textChars,
    htmlChars,
    textRatio,
  };
}

export function usefulSchemaTypes(types: string[]): string[] {
  return types.filter((t) => SCHEMA_TYPES.some((s) => t.toLowerCase() === s.toLowerCase() || t === "FAQPage"));
}

export function looksLikeHtml(body: string, contentType: string): boolean {
  if (/html|xml/i.test(contentType)) return true;
  return /<html|<head|<body|<title/i.test(body.slice(0, 2000));
}
