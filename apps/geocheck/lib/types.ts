export type FindingStatus = "pass" | "warn" | "fail";

export type Finding = {
  id: string;
  status: FindingStatus;
  title: { en: string; zh: string };
  detail: { en: string; zh: string };
  evidence?: string;
};

export type CategoryResult = {
  id: string;
  name: { en: string; zh: string };
  score: number;
  max: number;
  findings: Finding[];
};

export type ExtractedSite = {
  title: string;
  description: string;
  canonical: string;
  h1: string[];
  h2: string[];
  ogTitle: string;
  ogDescription: string;
  jsonLdTypes: string[];
  textChars: number;
  htmlChars: number;
  textRatio: number;
};

export type FixPack = {
  llmsTxt: string;
  robotsTxt: string;
  jsonLd: string;
};

export type AuditSuccess = {
  ok: true;
  url: string;
  finalUrl: string;
  domain: string;
  fetchedAt: string;
  cached: boolean;
  elapsedMs: number;
  score: number;
  categories: CategoryResult[];
  extracted: ExtractedSite;
  fixes: FixPack;
};

export type AuditFailure = {
  ok: false;
  code:
    | "invalid_url"
    | "blocked_target"
    | "timeout"
    | "unreachable"
    | "blocked_crawler"
    | "rate_limited"
    | "too_large";
  message: { en: string; zh: string };
};

export type AuditResponse = AuditSuccess | AuditFailure;
