import type { MetadataRoute } from "next";
import { INDEXABLE, SITE_URL } from "~/lib/site";

// Written once at build time (static export). Until launch (NEXT_PUBLIC_INDEXABLE=true) every crawler is turned
// away, as the pages' own robots tags say; the blog editor's pages never are indexed.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin/"] }], sitemap: `${SITE_URL}/sitemap.xml` };
}
