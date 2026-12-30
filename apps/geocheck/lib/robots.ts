export const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "PerplexityBot",
  "ClaudeBot",
  "Google-Extended",
  "CCBot",
] as const;

export type BotName = (typeof AI_BOTS)[number];

type Rule = { allow: boolean; path: string };
type Group = { agents: string[]; rules: Rule[] };

function parseRobots(text: string): { groups: Group[]; sitemaps: string[] } {
  const groups: Group[] = [];
  const sitemaps: string[] = [];
  let current: Group | null = null;
  let collectingAgents = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if (key === "user-agent") {
      if (!current || !collectingAgents) {
        current = { agents: [], rules: [] };
        groups.push(current);
        collectingAgents = true;
      }
      current.agents.push(value.toLowerCase());
      continue;
    }
    if ((key === "allow" || key === "disallow") && current) {
      collectingAgents = false;
      current.rules.push({ allow: key === "allow", path: value });
    }
  }
  return { groups, sitemaps };
}

function pathMatches(rulePath: string, target: string): boolean {
  if (rulePath === "") return false;
  const escaped = rulePath
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  const pattern = escaped.endsWith("\\$")
    ? `^${escaped.slice(0, -2)}$`
    : `^${escaped}`;
  try {
    return new RegExp(pattern).test(target);
  } catch {
    return target.startsWith(rulePath.replace(/\$$/, ""));
  }
}

function groupForBot(groups: Group[], bot: string): Group | null {
  const needle = bot.toLowerCase();
  const exact = groups.filter((g) => g.agents.includes(needle));
  if (exact.length) {
    return exact.reduce((acc, g) => ({
      agents: acc.agents,
      rules: acc.rules.concat(g.rules),
    }));
  }
  const star = groups.filter((g) => g.agents.includes("*"));
  if (!star.length) return null;
  return star.reduce((acc, g) => ({
    agents: acc.agents,
    rules: acc.rules.concat(g.rules),
  }));
}

export function isBotAllowed(robotsTxt: string, bot: string, path = "/"): boolean {
  const { groups } = parseRobots(robotsTxt);
  const group = groupForBot(groups, bot);
  if (!group) return true;
  let winner: Rule | null = null;
  for (const rule of group.rules) {
    if (!pathMatches(rule.path, path) && rule.path !== "") continue;
    if (rule.path === "") continue;
    if (!winner || rule.path.length >= winner.path.length) winner = rule;
  }
  if (!winner) return true;
  return winner.allow;
}

export function extractSitemaps(robotsTxt: string): string[] {
  return parseRobots(robotsTxt).sitemaps;
}

export function looksLikeRobots(text: string, contentType: string): boolean {
  if (/html/i.test(contentType) && /<html/i.test(text)) return false;
  return /user-agent\s*:/i.test(text) || /sitemap\s*:/i.test(text) || text.trim().length === 0;
}
