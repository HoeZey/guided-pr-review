import { expect, test, type Page } from "@playwright/test";
import { openHome } from "./open-home.ts";
import { openTab } from "./open-tab.ts";

const THEMES = ["dark", "light"] as const;
const MOCKUP = {
  dark: {
    accent: "rgb(94, 106, 210)",
    tint: "rgba(94, 106, 210, 0.18)",
    here: "rgb(150, 160, 247)",
    addedWord: "rgb(28, 79, 64)",
    removedWord: "rgb(101, 44, 58)",
    well: "rgb(20, 25, 38)",
    faint: "rgb(143, 155, 180)",
    page: "rgb(27, 33, 48)",
    card: "rgb(34, 42, 60)",
    cardHover: "rgb(40, 49, 71)",
    bookHover: "rgb(40, 49, 71)",
  },
  light: {
    accent: "rgb(94, 106, 210)",
    tint: "rgba(94, 106, 210, 0.12)",
    here: "rgb(94, 106, 210)",
    addedWord: "rgb(185, 232, 208)",
    removedWord: "rgb(251, 208, 215)",
    well: "rgb(255, 255, 255)",
    faint: "rgb(93, 105, 131)",
    page: "rgb(237, 241, 246)",
    card: "rgb(255, 255, 255)",
    cardHover: "rgb(247, 249, 252)",
    bookHover: "rgb(221, 228, 237)",
  },
} as const;

async function useTheme(page: Page, theme: (typeof THEMES)[number]) {
  await page.addInitScript((value) => localStorage.setItem("guided-pr-review-theme", value), theme);
}

/** Text under 4.5 to 1 and icons under 3 to 1, against the surfaces actually painted behind them. */
function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];
    const parse = (value: string): Rgba => {
      const parts = (value.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
      const scale = value.startsWith("color(") ? 255 : 1;
      return [parts[0] * scale, parts[1] * scale, parts[2] * scale, parts[3] ?? 1];
    };
    const over = (top: Rgba, under: Rgba): Rgba => [
      top[0] * top[3] + under[0] * (1 - top[3]),
      top[1] * top[3] + under[1] * (1 - top[3]),
      top[2] * top[3] + under[2] * (1 - top[3]),
      1,
    ];
    const luminance = ([r, g, b]: Rgba) => {
      const [x, y, z] = [r, g, b].map((channel) => {
        const c = channel / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const ratio = (a: Rgba, b: Rgba) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const background = (el: Element): Rgba => {
      const chain: Element[] = [];
      for (let node: Element | null = el; node; node = node.parentElement) chain.unshift(node);
      let out: Rgba = [255, 255, 255, 1];
      for (const node of chain) {
        out = over(parse(getComputedStyle(node).backgroundColor), out);
        // The file header paints its surface with a layer behind its children.
        if (node.matches(".file-head")) {
          out = over(parse(getComputedStyle(node, "::after").backgroundColor), out);
        }
      }
      return out;
    };
    const seen = (el: Element) =>
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      el.getBoundingClientRect().width > 1 &&
      !el.closest(":disabled");
    const failures = new Set<string>();
    const check = (el: Element, colour: string, min: number, what: string) => {
      let paint = parse(colour);
      for (let node: Element | null = el; node; node = node.parentElement) {
        paint = [paint[0], paint[1], paint[2], paint[3] * Number(getComputedStyle(node).opacity)];
      }
      const under = background(el);
      const got = ratio(over(paint, under), under);
      if (got < min) failures.add(`${what} ${got.toFixed(2)}`);
    };
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""}`;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      const text = node.textContent?.trim();
      if (!el || !text || el.closest("svg, script, style, option") || !seen(el)) continue;
      check(el, getComputedStyle(el).color, 4.5, `text ${name(el)} "${text.slice(0, 30)}"`);
    }
    for (const shape of document.querySelectorAll("svg :is(path, rect, circle)")) {
      const svg = shape.closest("svg")!;
      if (!seen(svg)) continue;
      const style = getComputedStyle(shape);
      // The stroke of the book's dot is the gap around it, in the colour of the surface.
      const gap = shape.matches(".guide-book .dot");
      const colour = style.stroke !== "none" && !gap ? style.stroke : style.fill;
      check(svg, colour, 3, `icon in ${name(svg.parentElement!)}`);
    }
    for (const input of document.querySelectorAll<HTMLInputElement>("input[placeholder]")) {
      if (input.value || !seen(input)) continue;
      const colour = getComputedStyle(input, "::placeholder").color;
      check(input, colour, 4.5, `placeholder "${input.placeholder}"`);
    }
    const checkDot = (dot: Element, style: CSSStyleDeclaration, under: Rgba) => {
      if (!seen(dot)) return;
      const paint = parse(style.backgroundColor);
      paint[3] *= Number(style.opacity);
      const got = ratio(over(paint, under), under);
      if (got < 3) failures.add(`dot ${name(dot)} ${got.toFixed(2)}`);
    };
    for (const tick of document.querySelectorAll(".toc-tick")) {
      checkDot(tick, getComputedStyle(tick, "::after"), background(tick));
    }
    for (const dot of document.querySelectorAll(".refresh-dot")) {
      checkDot(dot, getComputedStyle(dot), background(dot.parentElement!));
    }
    return [...failures];
  });
}

/** Reads the page again with the pointer on each visible match in turn. */
async function expectReadableUnderPointer(page: Page, selector: string) {
  const targets = await page.locator(selector).filter({ visible: true }).all();
  expect(targets.length, `nothing to point at: ${selector}`).toBeGreaterThan(0);
  for (const target of targets) {
    await target.hover();
    expect.soft(await lowContrast(page), `pointer on ${selector}`).toEqual([]);
  }
}

function hue(colour: string): { hue: number; chroma: number } {
  const [r, g, b] = (colour.match(/\d+/g) ?? []).map(Number);
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  if (!chroma) return { hue: 0, chroma };
  const base =
    max === r ? (g - b) / chroma : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  return { hue: (base * 60 + 360) % 360, chroma };
}

const isRed = (colour: string) => {
  const { hue: h, chroma } = hue(colour);
  return chroma > 30 && (h < 20 || h > 330);
};
const isGreen = (colour: string) => {
  const { hue: h, chroma } = hue(colour);
  return chroma > 30 && h > 80 && h < 180;
};

/** The font the browser drew the element with, not the one the stylesheet asked for. */
async function drawnWith(page: Page, selector: string) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
  await session.detach();
  return fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0];
}

test("Home, Guide and Diff ask no other host and draw the served fonts", async ({
  page,
  baseURL,
}) => {
  const elsewhere: string[] = [];
  // Cut the network off beyond the app itself.
  await page.route(
    (url) => url.origin !== new URL(baseURL!).origin,
    (route) => {
      elsewhere.push(route.request().url());
      return route.abort();
    },
  );
  const fontIs = async (selector: string, family: string) => {
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(async () => {
        const font = await drawnWith(page, selector);
        return font?.isCustomFont ? font.familyName : "not a served font";
      })
      .toContain(family);
  };

  await openHome(page);
  await fontIs(".home-card-title", "Atkinson Hyperlegible Next");
  await fontIs(".repo-badge", "Atkinson Hyperlegible Mono");
  await openTab(page, "guide");
  await fontIs(".guide-aside h2", "Atkinson Hyperlegible Next");
  await fontIs(".guide-why code", "Atkinson Hyperlegible Mono");
  await fontIs("main:not([hidden]) .diff .code span", "Atkinson Hyperlegible Mono");
  await openTab(page, "diff");
  await fontIs("main:not([hidden]) label.viewed", "Atkinson Hyperlegible Next");
  await fontIs("main:not([hidden]) .diff .code span", "Atkinson Hyperlegible Mono");
  expect(elsewhere).toEqual([]);
});

for (const theme of THEMES) {
  test(`text and icons have enough contrast, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await openHome(page);
    expect(await lowContrast(page), "Home").toEqual([]);
    for (const card of await page.locator(".home-card:visible").all()) {
      await card.hover();
      expect(await lowContrast(page), "Home, card under the pointer").toEqual([]);
    }

    await openTab(page, "guide");
    // A changed comment sits on the word surface, the hardest pair to read.
    await expect(page.locator("main:not([hidden]) .word-add").first()).toBeVisible();
    expect(await lowContrast(page), "Guide").toEqual([]);
    await page.locator("[data-reviewed-chapter]").first().check();
    expect(await lowContrast(page), "Guide, chapter reviewed").toEqual([]);
    await page.locator("[data-toggle-toc]").first().click();
    await expect(page.locator(".toc-panel")).toHaveCSS("opacity", "1");
    expect(await lowContrast(page), "Guide, sections open").toEqual([]);

    await openTab(page, "diff");
    expect(await lowContrast(page), "Diff, split").toEqual([]);
    await page.locator("[data-display-menu] summary").click();
    await page.locator('[data-diff-mode="unified"]').click();
    expect(await lowContrast(page), "Diff, unified").toEqual([]);
  });

  test(`Home keeps its contrast in the archive, the repository menu and under the pointer, ${theme}`, async ({
    page,
  }) => {
    await useTheme(page, theme);
    // Signed out, the app finds no repositories and no new commits, so answer both here.
    await page.route("**/api/repositories/search*", (route) =>
      route.fulfill({
        json: {
          repositories: ["harbour", "meadow"].map((name) => ({
            provider: "github",
            host: "github.com",
            owner: "example-org",
            name,
          })),
        },
      }),
    );
    await page.route("**/api/reviews", async (route) => {
      const response = await route.fetch();
      const listed = await response.json();
      listed.catalog[0].pullRequests[0].sourceCommit = "f".repeat(40);
      await route.fulfill({ response, json: listed });
    });
    await openHome(page);
    await expect(page.locator("[data-refresh-dot]")).toBeVisible();
    await expectReadableUnderPointer(page, ".header-actions button");
    await expectReadableUnderPointer(page, ".signin-notice button");

    await page.locator(".is-archived summary").click();
    await expect(page.locator(".is-archived .home-card").first()).toBeVisible();
    await expectReadableUnderPointer(page, ".is-archived .home-card");
    await expectReadableUnderPointer(page, ".home-card .icon-btn");

    await page.locator("[data-open-repositories]").click();
    expect(await lowContrast(page), "repositories panel").toEqual([]);
    await expectReadableUnderPointer(page, ".repos-panel header button");
    await page.locator('[data-open-repo-menu="github"]').click();
    await expectReadableUnderPointer(page, ".repo-menu button");
    await page.locator('[data-open-repo-menu="azure-devops"]').click();
    await expect(page.locator(".repo-menu")).toContainText("No repositories");
    expect(await lowContrast(page), "repository menu with nothing to add").toEqual([]);
    await page.locator('[data-open-repo-menu="azure-devops"]').click();

    await expectReadableUnderPointer(page, ".repo-row");
    await page.locator(".repo-row").first().hover();
    await page.locator(".repo-remove").first().click();
    await expectReadableUnderPointer(page, ".repo-confirm button");
  });

  test(`Guide and Diff keep their contrast under the pointer, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    await openTab(page, "guide");
    await page.locator("[data-reviewed-chapter]").first().check();
    await page.locator("[data-toggle-toc]").first().click();
    await expect(page.locator(".toc-panel")).toHaveCSS("opacity", "1");
    await expectReadableUnderPointer(page, ".toc-panel button");

    await openTab(page, "diff");
    await expectReadableUnderPointer(page, 'nav[aria-label="Files"] .tree-dir');
    await expectReadableUnderPointer(page, 'nav[aria-label="Files"] .tree-file');
    await page.locator(".tree-dir").first().click();
    await expectReadableUnderPointer(page, '.tree-dir[aria-expanded="false"]');
    await expectReadableUnderPointer(page, ".header-bar .icon-btn");
    await page.locator("[data-display-menu] summary").click();
    await expectReadableUnderPointer(page, ".display-panel button");
  });

  test(`an outdated guide and a missing guide keep their contrast, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    for (const review of ["outdated", "noGuide"] as const) {
      for (const tab of ["guide", "diff"] as const) {
        await openTab(page, tab, review);
        await expect(page.locator(".review-banner")).toHaveCount(review === "outdated" ? 1 : 0);
        expect(await lowContrast(page), `${review}, ${tab}`).toEqual([]);
        await expectReadableUnderPointer(page, ".header-bar .icon-btn");
      }
    }
  });

  test(`the accent is indigo, and where you are has the mockup's colour, ${theme}`, async ({
    page,
  }) => {
    await useTheme(page, theme);
    const { accent, tint, here } = MOCKUP[theme];
    await openTab(page, "guide");
    const main = page.locator("main:not([hidden])");
    await expect(page.locator('[role="tab"][data-tab="guide"]')).toHaveCSS(
      "border-bottom-color",
      accent,
    );
    await expect(main.locator('.file-pill[aria-current="true"]').first()).toHaveCSS(
      "background-color",
      tint,
    );

    // Where you are has its own indigo, brighter in the dark theme.
    await page.locator("[data-reviewed-chapter]").first().check();
    const reviewed = page.locator(".toc-tick.is-reviewed");
    await expect(reviewed.first()).toBeVisible();
    expect(
      await reviewed.evaluateAll((dots) => [
        ...new Set(dots.map((dot) => getComputedStyle(dot, "::after").backgroundColor)),
      ]),
    ).toEqual([here]);
    await expect(page.locator('.chapter-btn[aria-current="true"]')).toHaveCSS(
      "border-left-color",
      here,
    );
  });

  test(`the gap around the dot of an outdated book has the colour under it, ${theme}`, async ({
    page,
  }) => {
    await useTheme(page, theme);
    const surfaces = MOCKUP[theme];
    const book = page.locator('main:not([hidden]) button[data-guide-book="yellow"]');
    const expectOn = async (surface: string, when: string) => {
      const drawn = await book.evaluate((el) => {
        let under: Element = el;
        while (getComputedStyle(under).backgroundColor === "rgba(0, 0, 0, 0)") {
          under = under.parentElement!;
        }
        return {
          gap: getComputedStyle(el.querySelector(".dot")!).stroke,
          surface: getComputedStyle(under).backgroundColor,
        };
      });
      expect.soft(drawn, when).toEqual({ gap: surface, surface });
    };
    const focusBookByKeyboard = async () => {
      await book.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(book).toBeFocused();
    };

    await openHome(page);
    const card = page.locator('.home-card:has([data-guide-book="yellow"])');
    const title = card.locator(".home-card-title");
    await expectOn(surfaces.card, "Home, at rest");
    await title.hover();
    await expectOn(surfaces.cardHover, "Home, pointer on the card");
    await book.hover();
    await expectOn(surfaces.bookHover, "Home, pointer on the book");
    await title.hover();
    await focusBookByKeyboard();
    await expectOn(surfaces.bookHover, "Home, focus on the book and pointer on the card");
    await page.mouse.move(0, 0);
    await expectOn(surfaces.bookHover, "Home, focus on the book");
    await book.blur();
    // A card is pending only while the app fetches its pull request, so set the class here.
    await card.evaluate((el) => el.classList.add("is-pending"));
    await title.hover();
    await expectOn(surfaces.card, "Home, pointer on a pending card");
    await book.hover();
    await expectOn(surfaces.bookHover, "Home, pointer on the book of a pending card");

    await openTab(page, "guide", "outdated");
    await page.mouse.move(0, 0);
    await expectOn(surfaces.page, "Guide, at rest");
    await book.hover();
    await expectOn(surfaces.bookHover, "Guide, pointer on the book");
    await page.mouse.move(0, 0);
    await focusBookByKeyboard();
    await expectOn(surfaces.bookHover, "Guide, focus on the book");
  });

  test(`the file filter has the mockup's icon, height and surface, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    const { well, faint } = MOCKUP[theme];
    await openTab(page, "diff");
    const box = page.getByRole("searchbox", { name: "Filter files", exact: true });
    await expect(box).toHaveCSS("height", "34px");
    await expect(box).toHaveCSS("background-color", well);
    const { placeholder, textStart } = await box.evaluate((el) => ({
      placeholder: getComputedStyle(el, "::placeholder").color,
      textStart: el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft),
    }));
    expect(placeholder).toBe(faint);

    const icon = page.locator(".tree-filter svg");
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    await expect(icon).toHaveCSS("color", faint);
    const [boxAt, iconAt] = [(await box.boundingBox())!, (await icon.boundingBox())!];
    expect(iconAt.x).toBeGreaterThan(boxAt.x);
    expect(iconAt.x + iconAt.width).toBeLessThan(textStart);
    expect(iconAt.y + iconAt.height / 2).toBeCloseTo(boxAt.y + boxAt.height / 2, 0);
    // The icon lies over the box, and a click on it still reaches the box.
    await page.mouse.click(iconAt.x + iconAt.width / 2, iconAt.y + iconAt.height / 2);
    await expect(box).toBeFocused();
  });

  test(`changed words have the mockup's surfaces, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    const { addedWord, removedWord } = MOCKUP[theme];
    const expectSurfaces = async () => {
      const main = page.locator("main:not([hidden])");
      await expect(main.locator(".word-add").first()).toHaveCSS("background-color", addedWord);
      await expect(main.locator(".word-del").first()).toHaveCSS("background-color", removedWord);
    };
    await openTab(page, "guide");
    await expectSurfaces();
    await openTab(page, "diff");
    await expectSurfaces();
    await page.locator("[data-display-menu] summary").click();
    await page.locator('[data-diff-mode="unified"]').click();
    await expectSurfaces();
  });

  test(`syntax colours leave red and green to the changed lines, ${theme}`, async ({ page }) => {
    await useTheme(page, theme);
    for (const tab of ["guide", "diff"] as const) {
      await openTab(page, tab);
      const tokens = page.locator("main:not([hidden]) .code span[style]");
      const colours = await tokens.evaluateAll((spans) => [
        ...new Set(spans.map((span) => getComputedStyle(span).color)),
      ]);
      expect(colours.length).toBeGreaterThan(4);
      expect(colours.filter((colour) => isRed(colour) || isGreen(colour))).toEqual([]);

      const main = page.locator("main:not([hidden])");
      const colourOf = (selector: string) =>
        main
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).color);
      expect(isGreen(await colourOf(".file-head .add"))).toBe(true);
      expect(isRed(await colourOf(".file-head .del"))).toBe(true);
    }
  });
}
