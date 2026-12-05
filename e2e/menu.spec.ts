import { expect, test } from "@playwright/test";
import { watch } from "./helpers";
import { REAL } from "./urls";

test.describe("the Services menu (desktop)", () => {
  test("opens and closes from the keyboard, and Escape returns focus to its button", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${REAL}/`);
    const button = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" });
    const panel = page.locator("#services-menu");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toBeHidden();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toBeVisible();
    // The menu comes next in the Tab order (BUG-288).
    await page.keyboard.press("Tab");
    await expect(panel.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
    await page.keyboard.press("Space");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Space");
    await expect(panel).toBeHidden();
    expect(await problems()).toEqual([]);
  });

  test("Tab goes through every link in it, then on to Insights, and the menu closes (BUG-288)", async ({ page }) => {
    await page.goto(`${REAL}/`);
    const nav = page.getByRole("navigation", { name: "Main" });
    const panel = page.locator("#services-menu");
    await nav.getByRole("button", { name: "Services" }).focus();
    await page.keyboard.press("Enter");
    const links = await panel.getByRole("link").count();
    expect(links).toBeGreaterThan(10);
    for (let i = 0; i < links; i++) await page.keyboard.press("Tab");
    await expect(panel.getByRole("link").last()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link", { name: "Insights" })).toBeFocused();
    await expect(panel).toBeHidden();
  });

  test("never opens on hover alone, closes on a click outside, and its links are in the page while closed", async ({ page }) => {
    await page.goto(`${REAL}/insights/`);
    const button = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" });
    const panel = page.locator("#services-menu");
    await expect(panel.locator("a[href='/services/']")).toHaveCount(1);
    await button.hover();
    await expect(panel).toBeHidden();
    await button.click();
    await expect(panel).toBeVisible();
    await page.mouse.click(5, 800);
    await expect(panel).toBeHidden();
  });

  test("a link in it goes to the page and closes it", async ({ page }) => {
    await page.goto(`${REAL}/`);
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
    await page.locator("#services-menu").getByRole("link", { name: "Explore all services" }).click();
    await expect(page).toHaveURL(`${REAL}/services/`);
    await expect(page.locator("#services-menu")).toBeHidden();
  });
});

test.describe("the phone menu sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens as a sheet, holds the page still, expands Services, and Escape closes it", async ({ page }) => {
    const problems = await watch(page);
    await page.goto(`${REAL}/`);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    const button = page.getByRole("button", { name: "Menu" });
    const sheet = page.locator("#site-menu");
    await expect(sheet).toBeHidden();
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(sheet).toBeVisible();
    await expect(page.locator("body")).toHaveClass(/menu-open/);
    const services = sheet.locator("details");
    await expect(services.getByRole("link", { name: "Explore all services" })).toBeHidden();
    await services.locator("summary").click();
    await expect(services.getByRole("link", { name: "Explore all services" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page.locator("body")).not.toHaveClass(/menu-open/);
    expect(await problems()).toEqual([]);
  });

  test("a link in it goes to the page and closes it", async ({ page }) => {
    await page.goto(`${REAL}/`);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.locator("#site-menu").getByRole("link", { name: "Insights" }).click();
    await expect(page).toHaveURL(`${REAL}/insights/`);
    await expect(page.locator("#site-menu")).toBeHidden();
    await expect(page.locator("body")).not.toHaveClass(/menu-open/);
  });
});

test.describe("without JavaScript (BUG-289)", () => {
  test.use({ javaScriptEnabled: false });

  test("Services is a link to the services page", async ({ page }) => {
    await page.goto(`${REAL}/`);
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Services" })).toHaveCount(0);
    await nav.getByRole("link", { name: "Services" }).click();
    await expect(page).toHaveURL(`${REAL}/services/`);
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("Menu opens the full navigation through its address, so Services, Insights and About stay in reach", async ({ page }) => {
      await page.goto(`${REAL}/`);
      await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
      const sheet = page.locator("#site-menu");
      await expect(sheet).toBeHidden();
      await page.getByRole("link", { name: "Menu" }).click();
      await expect(page).toHaveURL(`${REAL}/#site-menu`);
      await expect(sheet).toBeVisible();
      await sheet.getByText("Services", { exact: true }).click();
      await expect(sheet.getByRole("link", { name: "All services" })).toBeVisible();
      for (const name of ["Insights", "About", "Contact"]) await expect(sheet.getByRole("link", { name, exact: true })).toBeVisible();
      await sheet.getByRole("link", { name: "About", exact: true }).click();
      await expect(page).toHaveURL(`${REAL}/about/`);
    });
  });
});

test.describe("the sticky header (DEC-400)", () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`at ${viewport.width}px it stays charcoal, shrinks to 56px with the reading line, and the menus hang from it`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${REAL}/services/`);
      const header = page.locator("header.topbar");
      const charcoal = "rgb(28, 31, 36)";
      await expect(header).toHaveCSS("background-color", charcoal);
      expect((await header.boundingBox())?.height).toBe(72);
      await expect(header.locator(".rail")).toBeHidden();

      await page.mouse.wheel(0, 1200);
      await expect(page.locator("html")).toHaveClass(/scrolled/);
      await expect(header).toHaveCSS("background-color", charcoal);
      // The bar is 56px at the top of the window; the header keeps its 72px in the page, slid 16px up behind the top
      // edge, so the page below does not move when it shrinks (BUG-295).
      const bar = await header.locator(":scope > .wrap").boundingBox();
      expect(bar?.y).toBe(0);
      expect(bar?.height).toBe(56);
      const box = await header.boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(56);
      const rail = header.locator(".rail");
      await expect(rail).toBeVisible();
      expect((await rail.boundingBox())?.width).toBe(viewport.width);
      await expect(header.locator(".right .btn")).toBeInViewport();

      if (viewport.width >= 1024) await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
      else await page.getByRole("button", { name: "Menu" }).click();
      const menu = page.locator(viewport.width >= 1024 ? "#services-menu" : "#site-menu");
      expect(Math.round((await menu.boundingBox())?.y ?? -1)).toBe(56);

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await page.mouse.wheel(0, -5000);
      await expect(page.locator("html")).not.toHaveClass(/scrolled/);
    });
  }

  test("at the foot of a page that scrolls only a little, the header settles and does not flicker (BUG-294)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${REAL}/company/`);
    // Scroll ranges of 40px (between the old line at 32px and 32 + 16, as QA found on Company details) and 60px.
    for (const range of [40, 60]) {
      // Set the page's length by setting the main content's height, whatever the page holds.
      await page.evaluate((r) => {
        window.scrollTo(0, 0);
        const main = document.querySelector("main")!;
        main.style.height = "";
        main.style.overflow = "hidden";
        const now = document.documentElement.scrollHeight - window.innerHeight;
        main.style.height = `${main.getBoundingClientRect().height + (r - now)}px`;
      }, range);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBe(range);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(300);
      const changes = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let n = 0;
            const watch = new MutationObserver(() => n++);
            watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
            setTimeout(() => {
              watch.disconnect();
              resolve(n);
            }, 1500);
          }),
      );
      expect(changes, `scroll range ${range}px`).toBe(0);
    }
  });

  test("an in-page link or Tab never lands under the header", async ({ page }) => {
    await page.goto(`${REAL}/privacy/`);
    await page.mouse.wheel(0, 600);
    await expect(page.locator("html")).toHaveClass(/scrolled/);
    const target = page.locator("main h2").nth(3);
    await target.evaluate((el) => {
      el.id ||= "scroll-target";
      location.hash = el.id;
    });
    const top = (await target.boundingBox())?.y ?? 0;
    expect(top).toBeGreaterThanOrEqual(56);
  });
});

test.describe("the footer (DEC-400)", () => {
  test("one navigation of three groups, each a heading over a list, with the lockup and the legal line", async ({ page }) => {
    await page.goto(`${REAL}/`);
    const footer = page.locator("footer#site-footer");
    await expect(footer.getByRole("navigation")).toHaveCount(1);
    const nav = footer.getByRole("navigation", { name: "Company, privacy and legal" });
    await expect(nav.getByRole("heading", { level: 2 })).toHaveText(["Company", "Privacy", "Legal"]);
    await expect(nav.locator(".grp > h2 + ul")).toHaveCount(3);
    await expect(nav.getByRole("link")).toHaveText(["Company details", "Contact", "Privacy notice", "Cookies", "Website terms of use", "Accessibility statement", "Security reporting policy"]);
    await expect(footer.locator(".lockup.on-dark .tagline")).toHaveText("ITSM. Reignited.");
    await expect(footer.locator(".legal")).toContainText("Ignova Limited. Registered in England and Wales, company number 17618398. Registered office:");
  });

  test("Company details shows the company number and where the company is registered, and nothing says pending", async ({ page }) => {
    await page.goto(`${REAL}/company/`);
    const facts = page.locator("dl.facts");
    await expect(facts.locator("div", { hasText: "Company number" }).locator("dd")).toHaveText("17618398");
    await expect(facts.locator("div", { hasText: "Registered in" }).locator("dd")).toHaveText("England and Wales");
    await expect(page.locator("body")).not.toContainText(/pending/i);
  });

  test("on a phone every footer link is a 44px target", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${REAL}/`);
    for (const link of await page.locator("footer#site-footer nav a").all()) expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("the footer's lockup (the Founder's drawing, 3 December)", () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`at ${viewport.width}px the motto starts under the n and its full stop ends on the a's right edge`, async ({ browser }) => {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 4 });
      await page.goto(`${REAL}/about/`);
      await page.evaluate(() => document.fonts.ready);
      const lockup = page.locator("footer .lockup");
      const logoHeight = (await lockup.locator("img").boundingBox())!.height;
      // At the foot of the page, so the sticky header covers none of it.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const shot = (await lockup.screenshot()).toString("base64");
      // The ink's edges, read from the rendered pixels: the logo's letters, and the motto under them.
      const edges = await page.evaluate(
        async ({ shot, logoHeight }) => {
          const img = new Image();
          img.src = `data:image/png;base64,${shot}`;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          const d = ctx.getImageData(0, 0, img.width, img.height).data;
          const ink = (x: number, y: number) => {
            const i = (y * img.width + x) * 4;
            return Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 60;
          };
          const span = (y0: number, y1: number, x0: number) => {
            let left = Infinity;
            let right = -1;
            for (let y = y0; y < y1; y++) for (let x = x0; x < img.width; x++) if (ink(x, y)) [left, right] = [Math.min(left, x), Math.max(right, x)];
            return { left: left / 4, right: (right + 1) / 4 };
          };
          const h = Math.round(logoHeight * 4);
          return { letters: span(Math.round(h * 0.4), Math.round(h * 0.7), 0), motto: span(Math.round(h * 0.85), img.height, Math.round(h * 1.5)) };
        },
        { shot, logoHeight },
      );
      expect(Math.abs(edges.motto.right - edges.letters.right)).toBeLessThanOrEqual(0.5);
      // The first letter's ink under the n, at 1.920 logo heights (the Founder's drawing), within half a pixel.
      expect(Math.abs(edges.motto.left - logoHeight * 1.92)).toBeLessThanOrEqual(0.5);
      await page.close();
    });
  }
});

// BUG-297 (DEC-403 F13): at 320px the menu button was mostly off the screen. The header's Book button shortens by width,
// and its name always starts with the word people see (WCAG 2.5.3).
test.describe("the header's Book button by width (BUG-297)", () => {
  for (const [width, visible, name] of [
    [320, "Book", "Book a free consultation"],
    [360, "Book", "Book a free consultation"],
    [379, "Book", "Book a free consultation"],
    [380, "Book a free consultation", "Book a free consultation"],
    [390, "Book a free consultation", "Book a free consultation"],
    [1023, "Book a free consultation", "Book a free consultation"],
    [1024, "Book a free 30-minute consultation", "Book a free 30-minute consultation"],
  ] as const) {
    test(`at ${width}px it shows "${visible}", and the menu button is fully on the screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/book/"]) {
        await page.goto(`${REAL}${path}`);
        const button = page.locator("header .right .btn");
        await expect(button).toHaveAccessibleName(name);
        // What is painted: the text of the parts not hidden or clipped away.
        // Text in document order, skipping any text whose element (or an ancestor inside the button) is hidden or clipped
        // to a visually hidden box; spans may nest ("30-minute" in its nowrap span, BUG-299).
        const shown = await button.evaluate((b) => {
          const painted = (el: Element | null): boolean =>
            !el || el === b || (el.checkVisibility() && getComputedStyle(el).position !== "absolute" && painted(el.parentElement));
          const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
          let text = "";
          for (let n = walker.nextNode(); n; n = walker.nextNode()) if (painted(n.parentElement)) text += n.textContent;
          return text.replace(/\s+/g, " ").trim();
        });
        expect(shown, path).toBe(visible);
        expect(await button.evaluate((b) => b.getBoundingClientRect().height), path).toBeLessThan(48);
        if (width < 1024) {
          const menu = (await page.locator("header .menu").boundingBox())!;
          expect(menu.x, path).toBeGreaterThanOrEqual(0);
          expect(menu.x + menu.width, path).toBeLessThanOrEqual(width);
          await page.locator("header .menu").click();
          await expect(page.locator("#site-menu")).toBeVisible();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      }
    });
  }
});

// BUG-298: from 1024 to 1279px the menu is a 2×2 grid; at 768px tall it ran off the bottom of the window. Open, it
// fits in the window, or scrolls itself so its last link can be reached.
test.describe("the Services menu in a short window (BUG-298)", () => {
  for (const [width, height] of [[1024, 768], [1279, 768], [1280, 800], [1024, 640]]) {
    test(`at ${width}×${height} the open menu fits, or scrolls to its last link`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`${REAL}/`);
      await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
      const menu = page.locator("#services-menu");
      await expect(menu).toBeVisible();
      const last = menu.getByRole("link").last();
      const fits = await menu.evaluate((m) => m.getBoundingClientRect().bottom <= window.innerHeight);
      // From 768px tall the menu fits as it is, with nothing to scroll (checked again with the Founder's descriptions,
      // 4 December 2026, and at 1280×800).
      if (height >= 768) expect(fits).toBe(true);
      if (!fits) {
        // Otherwise the menu itself scrolls, inside the window.
        expect(await menu.evaluate((m) => m.scrollHeight > m.clientHeight && getComputedStyle(m).overflowY !== "visible")).toBe(true);
        expect(await menu.evaluate((m) => m.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height);
      }
      // Tab to the last link (as a keyboard user would): it comes on to the screen, by scrolling the menu, not the page.
      await last.focus();
      await expect(last).toBeInViewport();
      const box = (await last.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      if (!fits) expect(await menu.evaluate((m) => m.scrollTop)).toBeGreaterThan(0);
    });
  }
});

// The UX Consultant's review of 51b85ae (Coulds 2 and 3, the PM's ruling).
test("from 1280px the four area lists start level, even when an area heading wraps", async ({ page }) => {
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${REAL}/`);
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
    const tops = await page.locator("#services-menu .mega-col ul").evaluateAll((lists) => lists.map((l) => Math.round(l.getBoundingClientRect().top)));
    expect(new Set(tops).size, `${width}: ${tops}`).toBe(1);
  }
});

test("on a phone each area's label links to its page, as a 44px target", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${REAL}/`);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#site-menu summary").click();
  const groups = await page.locator("#site-menu a.group").evaluateAll((as) => as.map((a) => [a.textContent?.trim(), a.getAttribute("href"), a.getBoundingClientRect().height]));
  expect(groups.map((g) => g[1])).toEqual(["/services/itsm-consultancy/", "/services/employee-lifecycle-management/", "/services/automation-and-productivity/", "/services/leadership-and-management/"]);
  for (const g of groups) expect(g[2] as number, String(g[0])).toBeGreaterThanOrEqual(44);
});
