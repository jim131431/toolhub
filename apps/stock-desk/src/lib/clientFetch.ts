const TIMEOUT_MESSAGE = "连接超时或暂时不可用，页面其余部分仍可使用。";

export async function fetchLocal(input: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { cache: "no-store", signal: controller.signal });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: TIMEOUT_MESSAGE }), {
      status: 504,
      headers: { "Content-Type": "application/json" },
    });
  } finally {
    window.clearTimeout(timer);
  }
}
