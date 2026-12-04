/**
 * Cloudflare Pages' _headers file, read the way Pages applies it, so the local server (serve.mjs) and the tests see
 * the same headers production will: every rule whose path matches applies, in order; a header named again is
 * joined with ", "; "! Name" removes a header set by an earlier rule. Paths may end in "*" (any remainder).
 */
export function parseHeaders(text) {
  const rules = [];
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      current = { path: raw.trim(), set: [], detach: [] };
      rules.push(current);
    } else if (current) {
      const line = raw.trim();
      if (line.startsWith("!")) current.detach.push(line.slice(1).trim().toLowerCase());
      else {
        const i = line.indexOf(":");
        current.set.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
      }
    }
  }
  return rules;
}

const matches = (rulePath, urlPath) => (rulePath.endsWith("*") ? urlPath.startsWith(rulePath.slice(0, -1)) : rulePath === urlPath);

/** The headers a path gets, as a Map of lower-case name to value. */
export function headersFor(rules, urlPath) {
  const out = new Map();
  for (const r of rules.filter((r) => matches(r.path, urlPath))) {
    for (const name of r.detach) out.delete(name);
    for (const [name, value] of r.set) {
      const k = name.toLowerCase();
      out.set(k, out.has(k) ? `${out.get(k)}, ${value}` : value);
    }
  }
  return out;
}
