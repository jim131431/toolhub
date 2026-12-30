export const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const SEC_UA = "Sample Company Name AdminContact@samplecompany.com";

export async function fetchText(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<{ status: number; text: string; headers: Headers }> {
  const { timeoutMs = 7000, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...rest,
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    return { status: res.status, text, headers: res.headers };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<{ status: number; json: T | null; text: string }> {
  const result = await fetchText(url, init);
  try {
    return { status: result.status, json: JSON.parse(result.text) as T, text: result.text };
  } catch {
    return { status: result.status, json: null, text: result.text };
  }
}

export function cookieHeaderFromResponse(headers: Headers): string {
  const getter = headers as Headers & { getSetCookie?: () => string[] };
  const cookies = typeof getter.getSetCookie === "function" ? getter.getSetCookie() : [];
  return cookies
    .map((item) => item.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}
