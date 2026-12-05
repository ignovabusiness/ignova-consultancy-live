import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// The booking form's fallback (DEC-409; design a01a772c, (d)): one heading and one sentence for every cause, in the
// form's place; email first, Microsoft's page second only when the build has its address. The Bookings address is read
// when lib/site.ts loads, so each case loads the form afresh.
async function load(bookingUrl: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BOOKING_URL", bookingUrl);
  return import("./booking");
}
async function render(bookingUrl: string, start: string | null = null) {
  const { Fallback } = await load(bookingUrl);
  return renderToStaticMarkup(<Fallback start={start} />);
}
const text = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim();
const buttons = (html: string) => [...html.matchAll(/<a [^>]*class="btn [^"]*"[^>]*>[^<]*<\/a>/g)].map((m) => m[0]);
const URL = "https://outlook.office.com/book/Example@example.test/";

afterEach(() => vi.unstubAllEnvs());

describe("the fallback", () => {
  it("with the Bookings address: one heading, one sentence, then email and Microsoft's page", async () => {
    const html = await render(URL);
    expect(html).toMatch(/^<div class="bk-grid"><div class="bk-form bk-fallback"><h2 id="bk-h2" tabindex="-1">Online booking isn&#x27;t available right now<\/h2>/);
    expect(text(html)).toBe(
      "Online booking isn't available right now Email hello@ignova.co.uk and we'll send you a time, or book on Microsoft's page (it opens on Microsoft Bookings, in a new tab). Email us for a time Book on Microsoft's page Prefer to write first? Contact us. Your name, work email and answers are held by Microsoft Bookings, in Ignova's own Microsoft 365, and used to run the call. The privacy notice says so in its own section.",
    );
    expect(html).toContain('<p id="bookings-note">');
    expect(buttons(html)).toEqual([
      '<a class="btn primary" href="mailto:hello@ignova.co.uk">Email us for a time</a>',
      `<a class="btn secondary" href="${URL}" target="_blank" rel="noreferrer" aria-describedby="bookings-note">Book on Microsoft&#x27;s page</a>`,
    ]);
    expect(html).toMatch(/<a class="link" href="\/contact\/?">Contact us<\/a>/);
    expect(html).toMatch(/<a class="link" href="\/privacy\/?">privacy notice<\/a>/);
  });

  it("without it: email alone, and nothing outside the site", async () => {
    const html = await render("");
    expect(text(html)).toContain("Email hello@ignova.co.uk and we'll send you a time. Email us for a time Prefer to write first?");
    expect(buttons(html)).toEqual(['<a class="btn primary" href="mailto:hello@ignova.co.uk">Email us for a time</a>']);
    expect(html).not.toMatch(/href="https?:/);
  });

  it("gives the email the chosen time as its subject (the UX Consultant's C5)", async () => {
    const html = await render(URL, "2026-12-10T10:00:00+00:00");
    const mailto = "mailto:hello@ignova.co.uk?subject=Booking%20request%3A%20Thursday%2010%20December%2C%2010%3A00";
    expect(html).toContain(`<a class="link" href="${mailto}">hello@ignova.co.uk</a>`);
    expect(buttons(html)[0]).toBe(`<a class="btn primary" href="${mailto}">Email us for a time</a>`);
  });
});

describe("the questions' order (design a01a772c)", () => {
  it("is by meaning: job title, department, organisation, size, sector, any other, then discuss", async () => {
    const { byMeaning } = await load(URL);
    const q = (id: string, key?: string) => ({ id, key, label: id, type: "text", required: false, maxLength: 10, multiline: false }) as Parameters<typeof byMeaning>[0][number];
    const order = byMeaning([q("discuss", "discuss"), q("org", "organisation"), q("other1"), q("sector", "sector"), q("job", "job_title"), q("size", "size"), q("other2"), q("dept", "department")]);
    expect(order.map((x) => x.id)).toEqual(["job", "dept", "org", "size", "sector", "other1", "other2", "discuss"]);
  });
});
