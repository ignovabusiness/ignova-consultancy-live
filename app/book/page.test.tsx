import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// Book (DEC-402 batch 1, design b76197b1; DEC-409, design a4697e4f): the panel carries the page's one action. Its server
// HTML is the booking form's fallback; a pre-launch build, with no Microsoft Bookings link yet, says to email (DEC-392). The link is read when lib/site.ts loads, so each case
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
  it("serves the booking form's fallback: email first, then Microsoft's own page in a new tab (DEC-409, design a4697e4f)", async () => {
    // The form itself starts only in the browser, with a Turnstile site key; the server HTML is its fallback.
    const html = await render(URL);
    const hero = html.slice(html.indexOf('<section class="page-hero'), html.indexOf('<aside class="hero-panel'));
    expect(hero).not.toMatch(/class="btn/);
    const buttons = [...html.matchAll(/<a [^>]*class="btn [^"]*"[^>]*>[^<]*<\/a>/g)].map((m) => m[0]);
    expect(buttons).toEqual([
      '<a class="btn primary" href="mailto:hello@ignova.co.uk">Email us for a time</a>',
      `<a class="btn secondary on-dark" href="${URL}" target="_blank" rel="noreferrer" aria-describedby="bookings-note">Book on Microsoft&#x27;s page</a>`,
    ]);
    expect(text(html)).toContain(
      "Our online booking isn't available right now. Email hello@ignova.co.uk and we'll send you a time, or book on Microsoft's page (it opens on Microsoft Bookings, in a new tab).",
    );
    expect(html).toMatch(/<p class="small" id="bookings-note">/);
    expect(html).not.toContain("Choose a time on Microsoft Bookings");
    // The form's section waits hidden, holding only its status region, so the region is there before anything is
    // announced in it (the UX Consultant's S3).
    expect(html).toContain('<section class="plate white bk" id="booking" hidden=""><div class="visually-hidden" role="status" id="bk-status"></div></section>');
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
    const outsidePanel = html.slice(0, html.indexOf('<aside class="hero-panel')) + html.slice(html.indexOf("</aside>"));
    expect(text(html)).not.toMatch(/remote, by video call|one-hour deep dive/);
    expect(text(outsidePanel)).not.toMatch(/Email us/);
    expect([...html.matchAll(/<section class="([^"]+)"/g)].map((m) => m[1])).toEqual(["page-hero dark dark-hero", "plate white bk", "plate white", "plate chalk"]); // bk: the booking form's section, hidden until it starts
    expect(html).not.toMatch(/class="[^"]*\b(close|end)\b/);
  });

  it("has one main heading, then h2s only: the panel, the three statement lists, How we work with you", async () => {
    const html = await render(URL);
    expect([...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]))).toEqual(["A free 30-minute consultation about one of your services or processes"]);
    expect([...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]))).toEqual(["Choose a time", "What the call covers", "The practical details", "What happens after you book", "How we work with you"]);
  });
});
