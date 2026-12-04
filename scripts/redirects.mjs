/**
 * Cloudflare Pages' _redirects file, read the way Pages applies it, so the local server (serve.mjs) redirects as
 * production will (DEC-403, C6): one rule a line, "from to [status]", the first rule that matches wins; a "from" ending
 * in "/*" also matches the address without anything after it, and ":splat" in "to" is what the "*" matched.
 */
export function parseRedirects(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const [from, to, status = "302"] = l.split(/\s+/);
      return { from, to, status: Number(status) };
    });
}

/** Where a path goes, as { to, status }, or null when no rule matches. The query string is kept. */
export function redirectFor(rules, url) {
  const [urlPath, query] = url.split(/\?(.*)/s);
  for (const r of rules) {
    let splat = null;
    if (r.from.endsWith("/*")) {
      const base = r.from.slice(0, -1);
      if (urlPath.startsWith(base)) splat = urlPath.slice(base.length);
      else continue;
    } else if (r.from !== urlPath) continue;
    const to = splat === null ? r.to : r.to.replace(":splat", splat);
    return { to: query ? `${to}?${query}` : to, status: r.status };
  }
  return null;
}
