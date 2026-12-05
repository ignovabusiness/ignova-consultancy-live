import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// Book (DEC-411, design a01a772c): booking only. A white opener, the booking form straight after it, the three statement
// lists, then How we work with you. Its server HTML is the form's fallback (DEC-409); a pre-launch build, with no
// Microsoft Bookings link yet, offers email alone (DEC-392). The link is read when lib/site.ts loads, so each case loads
// the page afresh.
async function render(bookingUrl: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BOOKING_URL", bookingUrl);
  const { default: Book } = await import("./page");
  return renderToStaticMarkup(<Book />);
}
const text = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim();
const URL = "https://outlook.office.com/book/Example@example.test/";

afterEach(() => vi.unstubAllEnvs());

describe("Book", () => {
  it("opens on white: the page label, the heading and the reassurance line, with no buttons (design a01a772c, C3)", async () => {
    const html = await render(URL);
    const open = html.slice(html.indexOf('<section class="page-open book"'), html.indexOf('<section class="plate white bk"'));
    expect(open).toMatch(/^<section class="page-open book"><div class="wrap open-grid"><div class="copy">/);
    expect(text(open)).toBe(
      "Book a free consultation A free 30-minute consultation about one of your services or processes A free, 30-minute conversation over Teams. No obligation or commitment needed. Supporting UK businesses.",
    );
    expect(open).not.toMatch(/class="btn|<aside/);
  });

  it("serves the booking form's fallback straight after the opener: email first, then Microsoft's own page in a new tab", async () => {
    // The form itself starts only in the browser, with a Turnstile site key; the server HTML is its fallback.
    const html = await render(URL);
    const booking = html.slice(html.indexOf('<section class="plate white bk"'), html.indexOf('<section class="plate white" id="the-call"'));
    expect(booking).toMatch(/^<section class="plate white bk" id="booking"><div class="visually-hidden" role="status" id="bk-status"><\/div><div class="wrap"><div class="bk-grid"><div class="bk-form bk-fallback">/);
    const buttons = [...html.matchAll(/<a [^>]*class="btn [^"]*"[^>]*>[^<]*<\/a>/g)].map((m) => m[0]);
    expect(buttons).toEqual([
      '<a class="btn primary" href="mailto:hello@ignova.co.uk">Email us for a time</a>',
      `<a class="btn secondary" href="${URL}" target="_blank" rel="noreferrer" aria-describedby="bookings-note">Book on Microsoft&#x27;s page</a>`,
    ]);
    expect(text(booking)).toContain(
      "Online booking isn't available right now Email hello@ignova.co.uk and we'll send you a time, or book on Microsoft's page (it opens on Microsoft Bookings, in a new tab).",
    );
    expect(booking).not.toContain("<form");
  });

  it("before launch, with no Bookings link, says to email hello@ignova.co.uk, with a button for it, and links nowhere outside the site", async () => {
    const html = await render("");
    const buttons = [...html.matchAll(/<a [^>]*class="btn [^"]*"[^>]*>([^<]*)<\/a>/g)].map((m) => m[0]);
    expect(buttons).toEqual(['<a class="btn primary" href="mailto:hello@ignova.co.uk">Email us for a time</a>']);
    expect(html).not.toMatch(/href="https?:/);
    expect(text(html)).toContain("Email hello@ignova.co.uk and we'll send you a time.");
  });

  it("sets out the call in three statement lists with the Product Manager's wording, then How we work with you, and no close", async () => {
    const html = await render(URL);
    expect([...html.matchAll(/<h2 class="label-caps sq-label sq">([^<]+)<\/h2>/g)].map((m) => m[1])).toEqual(["What the call covers", "The practical details", "What happens after you book"]);
    expect(html).toMatch(/<b>Length:<\/b> 30 minutes/);
    expect(html).toMatch(/<b>Where:<\/b> over Teams/);
    expect(html).toMatch(/<b>Who:<\/b> you and whoever runs the process with you; no preparation needed/);
    expect(text(html)).toContain("If it is useful, a free 60-minute discovery session about one piece of work, then a high-level Statement of Work within five working days");
    expect(text(html)).not.toMatch(/remote, by video call|one-hour deep dive/);
    expect([...html.matchAll(/<section class="([^"]+)"/g)].map((m) => m[1])).toEqual(["page-open book", "plate white bk", "plate white", "plate chalk"]);
    expect(html).not.toMatch(/class="[^"]*\b(close|end)\b/);
  });

  it("has one main heading, then h2s only: the fallback, the three statement lists, How we work with you", async () => {
    const html = await render(URL);
    expect([...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]))).toEqual(["A free 30-minute consultation about one of your services or processes"]);
    expect([...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]))).toEqual(["Online booking isn't available right now", "What the call covers", "The practical details", "What happens after you book", "How we work with you"]);
  });
});
