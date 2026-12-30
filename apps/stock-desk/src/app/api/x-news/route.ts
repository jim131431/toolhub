import { NextResponse } from "next/server";
import { cacheGet, cacheGetStale, cacheSet } from "@/lib/cache";
import { nowIso } from "@/lib/format";
import { loadLiveHeadlines, loadSeedSnapshot, translatePosts } from "@/lib/xnews";

export const dynamic = "force-dynamic";

export async function GET() {
  const cached = cacheGet<Record<string, unknown>>("api:x-news");
  if (cached) return NextResponse.json(cached, { headers: { "Cache-Control": "public, max-age=30" } });
  try {
    const snapshot = await loadSeedSnapshot();
    const [live, posts] = await Promise.all([loadLiveHeadlines(), translatePosts(snapshot.posts)]);
    const payload = {
      ok: true,
      source: snapshot.source,
      fetchedAt: nowIso(),
      data: {
        capturedAt: snapshot.captured_at,
        source: snapshot.source,
        stories: snapshot.stories,
        posts,
        liveHeadlines: live.headlines,
        liveSources: live.sources,
      },
    };
    cacheSet("api:x-news", payload, 60_000);
    return NextResponse.json(payload, { headers: { "Cache-Control": "public, max-age=30" } });
  } catch {
    const stale = cacheGetStale<Record<string, unknown>>("api:x-news");
    if (stale) return NextResponse.json(stale);
    return NextResponse.json(
      {
        ok: false,
        source: "财经快讯",
        fetchedAt: nowIso(),
        error: "财经快讯暂时不可用，请稍后再看。",
      },
      { status: 500 },
    );
  }
}
