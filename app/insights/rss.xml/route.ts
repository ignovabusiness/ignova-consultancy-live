import { articles } from "~/lib/insights";
import { feedXml } from "~/lib/insights-feed";
import { SITE_URL } from "~/lib/site";

// Written once at build time (static export): /insights/rss.xml.
export const dynamic = "force-static";

export function GET() {
  return new Response(feedXml(articles(), SITE_URL), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
