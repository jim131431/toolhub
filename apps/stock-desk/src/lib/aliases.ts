export type NameAlias = {
  symbol: string;
  label: string;
  names: string[];
};

export const NAME_ALIASES: NameAlias[] = [
  { symbol: "NVDA", label: "英伟达", names: ["英伟达", "辉达", "nvidia"] },
  { symbol: "AAPL", label: "苹果", names: ["苹果", "apple"] },
  { symbol: "SPY", label: "标普500", names: ["标普500", "标普 500", "标普", "sp500", "s&p500", "s&p 500"] },
  { symbol: "QQQ", label: "纳指", names: ["纳指", "纳斯达克", "纳斯达克100", "纳指100", "nasdaq"] },
  { symbol: "TSLA", label: "特斯拉", names: ["特斯拉", "tesla"] },
  { symbol: "MSFT", label: "微软", names: ["微软", "microsoft"] },
  { symbol: "AMZN", label: "亚马逊", names: ["亚马逊", "amazon"] },
  { symbol: "GOOGL", label: "谷歌", names: ["谷歌", "google", "alphabet"] },
  { symbol: "META", label: "Meta", names: ["meta", "脸书", "facebook"] },
  { symbol: "AMD", label: "超威", names: ["超威", "amd"] },
  { symbol: "TSM", label: "台积电", names: ["台积电", "tsmc"] },
  { symbol: "NFLX", label: "奈飞", names: ["奈飞", "网飞", "netflix"] },
  { symbol: "IWM", label: "罗素2000", names: ["罗素2000", "罗素", "iwm"] },
  { symbol: "DIA", label: "道指", names: ["道指", "道琼斯", "dow"] },
];

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

export function matchAliases(query: string): NameAlias[] {
  const q = normalizeName(query);
  if (!q) return [];
  return NAME_ALIASES.filter((item) => {
    if (normalizeName(item.symbol) === q || normalizeName(item.label) === q) return true;
    return item.names.some((name) => {
      const alias = normalizeName(name);
      return alias === q || (q.length >= 2 && alias.startsWith(q)) || (alias.length >= 2 && q.startsWith(alias));
    });
  });
}

export function chineseLabel(symbol: string): string | null {
  return NAME_ALIASES.find((item) => item.symbol === symbol.toUpperCase())?.label || null;
}
