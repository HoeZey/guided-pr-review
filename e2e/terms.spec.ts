// What only a real browser can show: the terms of the explanation highlighted in the code.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openTab } from "./open-tab.ts";
import { useLayout } from "./use-layout.ts";

const chapter = "main:not([hidden]) #section-rounding";
/** A chapter with all of rounding.ts, where a use of bankersRound comes before its definition. */
const wholeFile = "main:not([hidden]) #section-step-1";
const term = (page: Page, name: string, section = chapter) =>
  page.locator(`${section} .guide-why button.term`).filter({ hasText: new RegExp(`^${name}$`) });
/** The other chapter's roundToCents. */
const released = (page: Page) => term(page, "roundToCents", "main:not([hidden]) #section-release");

/** Each highlighted match: its text, the line it is in, and whether it is outside the chapter. */
const marked = (page: Page, id = "rounding") =>
  page.evaluate((id) =>
    [...(CSS.highlights.get("term") ?? [])].map((each) => {
      const range = each as Range;
      const line = range.startContainer.parentElement!.closest(".code")!.textContent!;
      return {
        text: range.toString(),
        next: line.charAt(line.indexOf(range.toString()) + range.toString().length),
        outside: !range.startContainer.parentElement!.closest(`#section-${id} .guide-stage`),
        line,
      };
    }),
    id,
  );

const count = async (page: Page) => (await marked(page)).length;

/** Tabs onto a term, so its focus is visible, wherever the focus was before. */
async function tabTo(page: Page, button: Locator) {
  await button.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
}

async function useTheme(page: Page, theme: "light" | "dark") {
  const html = page.locator("html");
  if ((await html.getAttribute("data-theme")) !== theme) {
    await page.locator("[data-display-menu] summary").click();
    await page.locator(".display-menu .theme-toggle").click();
    await page.locator("[data-display-menu] summary").click();
  }
  await expect(html).toHaveAttribute("data-theme", theme);
}

/** The colour that covers most of the first highlighted match, and the one the theme asks for. */
async function paintedColour(page: Page) {
  const clip = await page.evaluate(() => {
    const range = [...CSS.highlights.get("term")!][0] as Range;
    range.startContainer.parentElement!.scrollIntoView({ block: "center" });
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x, y, width, height };
  });
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const seen = new Map<string, number>();
    for (let at = 0; at < pixels.length; at += 4) {
      const hex = `#${[0, 1, 2].map((i) => pixels[at + i].toString(16).padStart(2, "0")).join("")}`;
      seen.set(hex, (seen.get(hex) ?? 0) + 1);
    }
    const style = getComputedStyle(document.documentElement);
    return {
      painted: [...seen].sort((a, b) => b[1] - a[1])[0][0],
      mark: style.getPropertyValue("--mark").trim(),
      text: style.getPropertyValue("--mark-text").trim(),
    };
  }, png);
}

function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, blue] = [1, 3, 5].map((at) => {
      const value = parseInt(hex.slice(at, at + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test("hover highlights every match of a whole name, in both layouts and themes", async ({ page }) => {
  await openTab(page, "guide", "manyChapters");
  // In split layout an unchanged line is on both sides.
  for (const [layout, theme, matches] of [
    ["unified", "dark", 2],
    ["split", "dark", 3],
    ["split", "light", 3],
    ["unified", "light", 2],
    ["unified", "dark", 2],
  ] as const) {
    const where = `${layout} ${theme}`;
    await useLayout(page, layout);
    await useTheme(page, theme);
    await term(page, "bankersRound", wholeFile).hover();
    // The code is painted again after a switch of theme; the highlight follows it.
    await expect.poll(() => count(page), { message: where }).toBe(matches);
    for (const match of await marked(page, "step-1")) {
      expect(match, where).toMatchObject({ text: "bankersRound", outside: false });
    }
    await page.mouse.move(0, 0);
    await expect.poll(() => count(page), { message: where }).toBe(0);
    // Focus keeps the highlight while the page scrolls to the match.
    await tabTo(page, term(page, "bankersRound", wholeFile));
    const colour = await paintedColour(page);
    expect(colour.painted, where).toBe(colour.mark);
    expect(contrast(colour.mark, colour.text), where).toBeGreaterThanOrEqual(4.5);
    await term(page, "bankersRound", wholeFile).blur();
    await expect.poll(() => count(page), { message: where }).toBe(0);
  }

  await openTab(page, "guide");
  await term(page, "invoice").hover();
  await expect.poll(() => count(page)).toBeGreaterThan(0);
  const lines = (await marked(page)).map((match) => match.line);
  expect(lines).toContain("    for invoice in invoices:");
  expect(lines).not.toContain("def print_totals(invoices):");
});

test("a term without a match is plain code and takes no focus", async ({ page }) => {
  await openTab(page, "guide");
  const why = page.locator(`${chapter} .guide-why`);
  await expect(why.locator("button.term")).toHaveText(["roundToCents", "bankersRound", "invoice"]);
  const plain = why.locator("code", { hasText: "beacon" });
  expect(
    await plain.evaluate((el) => ({
      focusable: Boolean(el.closest("button, a, [tabindex]")),
      line: getComputedStyle(el).textDecorationLine,
    })),
  ).toEqual({ focusable: false, line: "none" });
});

test("Tab highlights a term and Enter goes to its definition", async ({ page }) => {
  // Low enough for the definition to start below the window.
  await page.setViewportSize({ width: 1280, height: 320 });
  await openTab(page, "guide", "manyChapters");
  await tabTo(page, term(page, "bankersRound", wholeFile));
  await expect.poll(() => count(page)).toBe(2);
  const definition = page
    .locator(`${wholeFile} .line`)
    .filter({ hasText: "function bankersRound(value" })
    .locator(".gutter")
    .last();
  await page.locator("main:not([hidden])").evaluate((main) => (main.scrollTop = 0));
  await expect(definition).not.toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(definition).toBeInViewport({ ratio: 1 });
  await expect(term(page, "bankersRound", wholeFile)).toBeFocused();
  await openTab(page, "guide");
  await term(page, "roundToCents").focus();
  await page.keyboard.press("Tab");
  await expect(term(page, "bankersRound")).toBeFocused();
  await expect.poll(() => count(page)).toBe(1);
  await page.keyboard.press("Tab");
  await expect(term(page, "invoice")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => count(page)).toBe(0);
});

/** Expects this term, given as "chapter name", to look active with its own matches highlighted, and no other. */
const expectActive = (page: Page, name: string | null) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const inChapter = (el: Element, text: string) =>
          `${el.closest<HTMLElement>(".guide-section")!.dataset.chapter} ${text}`;
        const ranges = [...(CSS.highlights.get("term") ?? [])] as Range[];
        return {
          look: [...document.querySelectorAll("button.term")]
            .filter((el) => getComputedStyle(el.firstElementChild!).textDecorationColor === "rgba(0, 0, 0, 0)")
            .map((el) => inChapter(el, el.textContent!)),
          matches: [
            ...new Set(ranges.map((range) => inChapter(range.startContainer.parentElement!, range.toString()))),
          ],
        };
      }),
    )
    .toEqual({ look: name ? [name] : [], matches: name ? [name] : [] });

test("pointing follows what the event says, also when the browser has not updated :hover yet", async ({ page }) => {
  await openTab(page, "guide");
  // Firefox updates :hover after it has sent the event. Here the pointer is never on the term.
  await term(page, "invoice").dispatchEvent("pointerover");
  await expectActive(page, "rounding invoice");
  await term(page, "invoice").dispatchEvent("pointerout");
  await expectActive(page, null);
});

test("the term that was pointed at or tabbed to last is active", async ({ page }) => {
  await openTab(page, "guide");
  await term(page, "roundToCents").hover();
  await tabTo(page, term(page, "bankersRound"));
  await expectActive(page, "rounding bankersRound");
  // A small move of the mouse on the same term is not pointing at it again.
  await term(page, "roundToCents").hover({ position: { x: 4, y: 4 } });
  await expectActive(page, "rounding bankersRound");
  await page.keyboard.press("Tab");
  await expectActive(page, "rounding invoice");
  // On to a control that is not a term: the pointer still is on one.
  await page.keyboard.press("Tab");
  await expect(page.locator("button.term:focus")).toHaveCount(0);
  await expectActive(page, "rounding roundToCents");
  await page.keyboard.press("Shift+Tab");
  await expectActive(page, "rounding invoice");
  await term(page, "bankersRound").hover();
  await expectActive(page, "rounding bankersRound");
  // A return to the window is not a new Tab.
  await term(page, "invoice").dispatchEvent("focusin");
  await expectActive(page, "rounding bankersRound");
  await page.mouse.move(0, 0);
  await expectActive(page, "rounding invoice");
});

test("a term that scrolls under a resting pointer does not outrank the focused one", async ({ page }) => {
  await openTab(page, "guide");
  await tabTo(page, term(page, "bankersRound"));
  // What the browser sends then: no pointermove follows.
  await term(page, "invoice").dispatchEvent("pointerover");
  await expectActive(page, "rounding bankersRound");
  await term(page, "bankersRound").blur();
  await expectActive(page, "rounding invoice");
});

test("Tab after a click on a term highlights the next one", async ({ page }) => {
  await openTab(page, "guide");
  await term(page, "roundToCents").click();
  await page.keyboard.press("Tab");
  await expect(term(page, "bankersRound")).toBeFocused();
  await expectActive(page, "rounding bankersRound");
});

test("a focused term is active again when the pointer leaves a term of another chapter", async ({ page }) => {
  await openTab(page, "guide");
  await tabTo(page, released(page));
  await expectActive(page, "release roundToCents");
  await term(page, "roundToCents").hover();
  await expectActive(page, "rounding roundToCents");
  await page.mouse.move(0, 0);
  await expectActive(page, "release roundToCents");
});

test("a term that is drawn again while it is active leaves nothing behind", async ({ page }) => {
  await openTab(page, "guide");
  // Its line is a changed one, so it stays a term when unchanged lines are hidden.
  const kept = () => term(page, "bankersRound", "main:not([hidden]) #section-release");
  for (const enter of [
    () => kept().dispatchEvent("pointerover"),
    () => tabTo(page, kept()),
  ]) {
    await enter();
    await expectActive(page, "release bankersRound");
    const before = await kept().elementHandle();
    // Clicked by script, so neither the pointer nor the focus leaves the term first.
    await page.locator("[data-hide-unchanged]").evaluate((button: HTMLElement) => button.click());
    await expect.poll(() => before!.evaluate((button) => button.isConnected)).toBe(false);
    await expectActive(page, null);
  }
  await kept().hover();
  await expectActive(page, "release bankersRound");
});

test("a clicked term is active only while its focus is visible", async ({ page }) => {
  await openTab(page, "guide");
  await term(page, "bankersRound").click();
  await page.mouse.move(0, 0);
  await expectActive(page, null);
  // What the browser sends when the reviewer comes back to the window. Playwright's pages never lose it.
  await term(page, "bankersRound").dispatchEvent("focusin");
  await expect(term(page, "bankersRound")).toBeFocused();
  await expectActive(page, null);
  // A key makes the focus visible without moving it.
  await page.keyboard.press("Shift");
  await expectActive(page, "rounding bankersRound");
});

for (const layout of ["unified", "split"] as const) {
  test(`${layout}: a click opens a collapsed file and shows the definition`, async ({ page }) => {
    await openTab(page, "guide", "manyChapters");
    await useLayout(page, layout);
    const file = page.locator(`${wholeFile} .file[data-path="src/checkout/totals/rounding.ts"]`);
    await file.locator("[data-toggle-path]").click();
    await expect(file).toHaveAttribute("data-collapsed", "true");
    await term(page, "bankersRound", wholeFile).click();
    await expect(file).toHaveAttribute("data-collapsed", "false");
    await expect(
      file.locator(".line").filter({ hasText: "function bankersRound(value" }).last(),
    ).toBeInViewport();
  });
}

test("a click works in a browser without the highlight API", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(CSS, "highlights", { value: undefined }));
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await openTab(page, "guide", "manyChapters");
  await term(page, "bankersRound", wholeFile).click();
  await expect(
    page.locator(`${wholeFile} .line`).filter({ hasText: "function bankersRound(value" }),
  ).toBeInViewport();
  expect(errors).toEqual([]);
});
