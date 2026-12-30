import { NextRequest, NextResponse } from "next/server";
import { runAudit } from "@/lib/audit";
import { allowRequest } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  if (!allowRequest(clientIp(req))) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message: {
          en: "Too many audits from this network. Wait a minute and try again.",
          zh: "该网络请求过于频繁，请稍后再试。",
        },
      },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_url",
        message: { en: "Send JSON with a url field.", zh: "请发送包含 url 字段的 JSON。" },
      },
      { status: 400 },
    );
  }

  const url = typeof body === "object" && body && "url" in body ? String((body as { url: unknown }).url || "") : "";
  if (url.length > 2048) {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_url",
        message: { en: "URL is too long.", zh: "网址过长。" },
      },
      { status: 400 },
    );
  }

  const result = await runAudit(url);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
