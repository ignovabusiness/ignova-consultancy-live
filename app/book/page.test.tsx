import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// Book (DEC-402 batch 1, design b76197b1): the panel carries the page's one action; a pre-launch build, with no
// Microsoft Bookings link yet, says to email instead (DEC-392). The link is read when lib/site.ts loads, so each case
// loads the page afresh.
async function render(bookingUrl: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BOOKING_URL", bookingUrl);
  const { default: Book } = await import("./page");
  return renderToStaticMarkup(<Book />);
}
const text = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const URL = "https://outlook.office.com/book/Example@example.test/";

afterEach(() => vi.unstubAllEnvs());

describe("Book", () => {
  it("has no buttons in the hero: the panel's Bookings link is the page's one primary action, in a new tab", async () => {
    const html = await render(URL);
    const hero = html.slice(html.indexOf('<section class="page-hero'), html.indexOf('<aside class="hero-panel'));
    expect(hero).not.toMatch(/class="btn/);
    const buttons = [...html.matchAll(/<a [^>]*class="btn [^"]*"[^>]*>/g)].map((m) => m[0]);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toContain('class="btn primary"');
    expect(buttons[0]).toContain(`href="${URL}"`);
    expect(buttons[0]).toContain('target="_blank"');
    expect(buttons[0]).toContain('rel="noreferrer"');
    expect(text(html)).toContain("The calendar opens on Microsoft Bookings, in a new tab. Ignova's website sets no cookies for this.");
    expect(html).toMatch(/>Choose a time on Microsoft Bookings<\/a>/);
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("Email us for a time");
  });

  it("before launch, with no Bookings link, says to email hello@ignova.co.uk, with a button for it, and links nowhere outside the site", async () => {
    const html = await render("");
    const buttons = [...html.matchAll(/<a [^>]*class="btn [^"]*"[^>]*>([^<]*)<\/a>/g)].map((m) => m[0]);
    expect(buttons).toEqual(['<a class="btn primary" href="mailto:hello@ignova.co.uk">Email us for a time</a>']);
    expect(html).not.toMatch(/href="https?:/);
    expect(html).toContain('href="mailto:hello@ignova.co.uk"');
    expect(text(html)).toContain("Online booking opens soon. Until then, email hello@ignova.co.uk and we will send you a time.");
  });

  it("keeps the panel's other two links as links in a sentence", async () => {
    const html = await render(URL);
    const panel = html.slice(html.indexOf('<aside class="hero-panel'), html.indexOf("</aside>"));
    expect(panel).toMatch(/aria-labelledby="hero-panel-title"/);
    expect(text(panel)).toContain("Prefer to write first? Contact us.");
    expect(panel).toMatch(/<a class="link" href="\/contact\/?">Contact us<\/a>/);
    expect(panel).toMatch(/<a class="link" href="\/privacy\/?">privacy notice<\/a>/);
  });

  it("sets out the call in three statement lists with the Product Manager's wording, then How we work with you, and no close", async () => {
    const html = await render(URL);
    expect([...html.matchAll(/<h2 class="label-caps sq-label sq">([^<]+)<\/h2>/g)].map((m) => m[1])).toEqual(["What the call covers", "The practical details", "What happens after you book"]);
    expect(html).toMatch(/<b>Length:<\/b> 30 minutes/);
    expect(html).toMatch(/<b>Where:<\/b> over Teams/);
    expect(html).toMatch(/<b>Who:<\/b> you and whoever runs the process with you; no preparation needed/);
    expect(text(html)).toContain("If it is useful, a free 60-minute discovery session about one piece of work, then a high-level Statement of Work within five working days");
    expect(text(html)).not.toMatch(/remote, by video call|one-hour deep dive|Email us/);
    expect([...html.matchAll(/<section class="([^"]+)"/g)].map((m) => m[1])).toEqual(["page-hero dark dark-hero", "plate white", "plate chalk"]);
    expect(html).not.toMatch(/class="[^"]*\b(close|end)\b/);
  });

  it("has one main heading, then h2s only: the panel, the three statement lists, How we work with you", async () => {
    const html = await render(URL);
    expect([...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]))).toEqual(["A free 30-minute consultation about one of your services or processes"]);
    expect([...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]))).toEqual(["Choose a time", "What the call covers", "The practical details", "What happens after you book", "How we work with you"]);
  });
});
