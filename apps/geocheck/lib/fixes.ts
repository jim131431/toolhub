import type { ExtractedSite, FixPack } from "./types";

function clip(text: string, n: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  return `${t.slice(0, n - 1).trim()}…`;
}

export function buildFixPack(opts: {
  origin: string;
  domain: string;
  extracted: ExtractedSite;
}): FixPack {
  const { origin, domain, extracted } = opts;
  const name = extracted.title || extracted.h1[0] || domain;
  const summary =
    extracted.description ||
    extracted.ogDescription ||
    extracted.h1[0] ||
    `${name} official website.`;

  const links = [
    `- [${clip(name, 80)}](${origin}/): ${clip(summary, 140)}`,
    ...extracted.h2.slice(0, 6).map((h) => `- ${clip(h, 100)}`),
  ];

  const llmsTxt = [
    `# ${clip(name, 90)}`,
    "",
    `> ${clip(summary, 220)}`,
    "",
    `${clip(name, 90)} helps visitors and AI search systems understand what ${domain} offers.`,
    "",
    "## Key pages",
    "",
    ...links,
    "",
    "## Optional",
    "",
    `- [Sitemap](${origin}/sitemap.xml)`,
    "",
  ].join("\n");

  const robotsTxt = [
    "# GeoCheck recommended robots.txt — allow major AI search crawlers",
    "User-agent: *",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
    "",
    "User-agent: CCBot",
    "Allow: /",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");

  const jsonLdObj = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: clip(name, 90),
        url: origin,
        description: clip(summary, 220),
      },
      {
        "@type": "SoftwareApplication",
        name: clip(name, 90),
        url: origin,
        applicationCategory: "WebApplication",
        operatingSystem: "Any",
        description: clip(summary, 220),
      },
      {
        "@type": "Organization",
        name: clip(name, 90),
        url: origin,
      },
    ],
  };

  const jsonLd = `<script type="application/ld+json">\n${JSON.stringify(jsonLdObj, null, 2)}\n</script>\n`;

  return { llmsTxt, robotsTxt, jsonLd };
}
