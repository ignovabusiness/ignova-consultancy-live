/**
 * Visitor statistics (DEC-391): Cloudflare Web Analytics, which sets no cookies. Off until the public site token is
 * set at build (NEXT_PUBLIC_CF_ANALYTICS_TOKEN); then one script tag, no package. The only place analytics lives, so
 * it can be swapped for another provider in one file.
 */
export function Analytics({ token = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN ?? "" }: { token?: string }) {
  if (!/^[A-Za-z0-9]{16,64}$/.test(token)) return null;
  return <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token })} />;
}
