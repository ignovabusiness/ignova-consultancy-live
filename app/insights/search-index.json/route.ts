import { articles } from "~/lib/insights";
import { entryFor } from "~/lib/insights-pages";

// Written once at build time (static export): the search index the Insights list filters in the browser.
export const dynamic = "force-static";

export function GET() {
  return Response.json(articles().map(entryFor));
}
