import dns from "node:dns/promises";
import net from "node:net";
import { Agent, fetch as undiciFetch } from "undici";

const MAX_REDIRECTS = 5;
const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8000;
const ALLOWED_PORTS = new Set(["", "80", "443"]);

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.goog",
  "kubernetes",
  "kubernetes.default",
  "kubernetes.default.svc",
]);

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".intranet",
  ".lan",
  ".home",
  ".corp",
  ".localdomain",
  ".svc",
  ".cluster.local",
];

export class FetchError extends Error {
  code: "invalid_url" | "blocked_target" | "timeout" | "unreachable" | "blocked_crawler" | "too_large";
  constructor(
    code: FetchError["code"],
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

export type SafeResponse = {
  url: string;
  finalUrl: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  contentType: string;
};

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, oct) => (acc << 8) + Number(oct), 0) >>> 0;
}

function inCidr4(ip: string, cidr: string): boolean {
  const [base, bitsStr] = cidr.split("/");
  const bits = Number(bitsStr);
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

function expandIpv6(ip: string): string {
  const lower = ip.toLowerCase();
  if (lower.includes(".")) {
    const lastColon = lower.lastIndexOf(":");
    const v4 = lower.slice(lastColon + 1);
    if (net.isIP(v4) === 4) {
      const n = ipv4ToInt(v4);
      const hi = ((n >>> 16) & 0xffff).toString(16);
      const lo = (n & 0xffff).toString(16);
      return expandIpv6(`${lower.slice(0, lastColon)}:${hi}:${lo}`);
    }
  }
  const [head, tail] = lower.split("::");
  const headParts = head ? head.split(":") : [];
  const tailParts = tail ? tail.split(":") : [];
  const missing = 8 - headParts.length - tailParts.length;
  const parts = [...headParts, ...Array(Math.max(missing, 0)).fill("0"), ...tailParts];
  return parts.map((p) => p.padStart(4, "0")).join(":");
}

export function isBlockedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const blocked = [
      "0.0.0.0/8",
      "10.0.0.0/8",
      "100.64.0.0/10",
      "127.0.0.0/8",
      "169.254.0.0/16",
      "172.16.0.0/12",
      "192.0.0.0/24",
      "192.0.2.0/24",
      "192.168.0.0/16",
      "198.18.0.0/15",
      "198.51.100.0/24",
      "203.0.113.0/24",
      "224.0.0.0/4",
      "240.0.0.0/4",
      "255.255.255.255/32",
    ];
    return blocked.some((cidr) => inCidr4(ip, cidr));
  }
  if (version === 6) {
    const full = expandIpv6(ip);
    if (full === "0000:0000:0000:0000:0000:0000:0000:0001") return true;
    if (full === "0000:0000:0000:0000:0000:0000:0000:0000") return true;
    const first = parseInt(full.slice(0, 4), 16);
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
    if ((first & 0xff00) === 0xff00) return true; // multicast
    if (full.startsWith("2001:0db8")) return true;
    // IPv4-mapped and IPv4-compatible
    if (full.startsWith("0000:0000:0000:0000:0000:ffff:")) {
      const hi = parseInt(full.slice(30, 34), 16);
      const lo = parseInt(full.slice(35, 39), 16);
      const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
      return isBlockedIp(v4);
    }
    return false;
  }
  return true;
}

function hostnameBlocked(hostname: string): boolean {
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (!host) return true;
  if (BLOCKED_HOSTS.has(host)) return true;
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return true;
  if (host === "0" || host === "0.0.0.0") return true;
  // Decimal / hex / octal IPv4 tricks that URL parsers sometimes leave as hostnames
  if (/^\d+$/.test(host)) return true;
  if (/^0x[0-9a-f]+$/i.test(host)) return true;
  return false;
}

export function normalizePublicUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed) throw new FetchError("invalid_url", "empty");
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new FetchError("invalid_url", "parse");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchError("invalid_url", "scheme");
  }
  if (url.username || url.password) {
    throw new FetchError("blocked_target", "userinfo");
  }
  if (!ALLOWED_PORTS.has(url.port)) {
    throw new FetchError("blocked_target", "port");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (hostnameBlocked(hostname)) {
    throw new FetchError("blocked_target", "host");
  }
  if (net.isIP(hostname) && isBlockedIp(hostname)) {
    throw new FetchError("blocked_target", "ip");
  }
  url.hash = "";
  return url;
}

async function resolvePublicAddresses(hostname: string): Promise<{ address: string; family: number }[]> {
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) throw new FetchError("blocked_target", "ip");
    return [{ address: hostname, family: net.isIP(hostname) }];
  }
  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new FetchError("unreachable", "dns");
  }
  if (!records.length) throw new FetchError("unreachable", "dns");
  // Some sandboxes resolve every public host to 198.18.0.0/15 and route
  // those addresses through an egress proxy. Allow that only when every
  // answer is in that range. Literal 198.18 URLs stay blocked above.
  const egressProxy = records.every(
    (rec) => rec.family === 4 && inCidr4(rec.address, "198.18.0.0/15"),
  );
  if (egressProxy) return records;
  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new FetchError("blocked_target", "resolved");
    }
  }
  return records;
}

function pinnedAgent(address: string, family: number): Agent {
  return new Agent({
    connect: {
      timeout: TIMEOUT_MS,
      lookup: (_hostname, options, callback) => {
        if (options && typeof options === "object" && "all" in options && options.all) {
          callback(null, [{ address, family }] as unknown as string, family);
          return;
        }
        callback(null, address, family);
      },
    },
    headersTimeout: TIMEOUT_MS,
    bodyTimeout: TIMEOUT_MS,
  });
}

function headerMap(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

async function readLimited(res: Awaited<ReturnType<typeof undiciFetch>>): Promise<string> {
  const len = res.headers.get("content-length");
  if (len && Number(len) > MAX_BYTES) {
    throw new FetchError("too_large", "content-length");
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      try {
        await reader.cancel();
      } catch {
        /* ignore */
      }
      throw new FetchError("too_large", "body");
    }
    chunks.push(value);
  }
  const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return buf.toString("utf8");
}

export async function safeFetch(rawUrl: string, accept = "*/*"): Promise<SafeResponse> {
  let current = normalizePublicUrl(rawUrl);
  const original = current.toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const hostname = current.hostname.replace(/^\[|\]$/g, "");
    const addresses = await resolvePublicAddresses(hostname);
    const chosen = addresses.find((a) => a.family === 4) ?? addresses[0];
    const agent = pinnedAgent(chosen.address, chosen.family);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res: Awaited<ReturnType<typeof undiciFetch>>;
    try {
      res = await undiciFetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        dispatcher: agent,
        signal: controller.signal,
        headers: {
          Accept: accept,
          "User-Agent": "GeoCheck/1.0 (+https://geocheck.audit; public GEO auditor)",
          "Accept-Language": "en,zh;q=0.8",
        },
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "AbortError" || name === "TimeoutError") {
        throw new FetchError("timeout", "timeout");
      }
      throw new FetchError("unreachable", "network");
    } finally {
      clearTimeout(timer);
      await agent.close();
    }

    const status = res.status;
    if (status >= 300 && status < 400) {
      const location = res.headers.get("location");
      try {
        await res.body?.cancel();
      } catch {
        /* ignore */
      }
      if (!location) throw new FetchError("unreachable", "redirect");
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        throw new FetchError("blocked_target", "redirect");
      }
      current = normalizePublicUrl(next.toString());
      continue;
    }

    const body = await readLimited(res);
    const headers = headerMap(res.headers as unknown as Headers);
    return {
      url: original,
      finalUrl: current.toString(),
      status,
      headers,
      body,
      contentType: headers["content-type"] || "",
    };
  }
  throw new FetchError("blocked_target", "redirects");
}

export function originOf(url: URL): string {
  return `${url.protocol}//${url.host}`;
}
