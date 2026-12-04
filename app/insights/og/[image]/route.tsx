import { categories } from "~/lib/categories";
import { articles } from "~/lib/insights";
import { INSIGHTS_TITLE } from "~/lib/insights-pages";
import { previewImage } from "~/lib/insights-og";

// Written once at build time (static export): /insights/og/<key>.png for the list, each category and each article.
// A card without a picture of its own is text only (DEC-402 batch 3), so there is no plain card picture.
export const dynamic = "force-static";
export const dynamicParams = false;

function previews() {
  return new Map<string, { eyebrow: string; title: string }>([
    ["insights.png", { eyebrow: INSIGHTS_TITLE, title: "Plain advice on IT service management, written to be used" }],
    ...categories().map((c) => [`category-${c.slug}.png`, { eyebrow: INSIGHTS_TITLE, title: c.name }] as const),
    ...articles().map((a) => [`${a.slug}.png`, { eyebrow: a.category.name, title: a.title }] as const),
  ]);
}

export const generateStaticParams = () => [...previews().keys()].map((image) => ({ image }));

export async function GET(_request: Request, { params }: { params: Promise<{ image: string }> }) {
  const { image } = await params;
  const preview = previews().get(image);
  if (!preview) return new Response("Not found", { status: 404 });
  return previewImage(preview);
}
