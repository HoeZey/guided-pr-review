// What only real layout can show: code that scrolls sideways under its line numbers.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openTab } from "./open-tab.ts";
import { useLayout } from "./use-layout.ts";

/** The hunk with the one line that is wider than the screen. It is an added line. */
function longHunk(page: Page, selector: string): Locator {
  return page.locator(`main:not([hidden]) ${selector}`).filter({ hasText: "const explanation" }).first();
}

const scrollLeft = (scroller: Locator) => scroller.evaluate((el) => el.scrollLeft);
const scrollTo = (scroller: Locator, left: number) =>
  scroller.evaluate((el, x) => (el.scrollLeft = x), left);
const range = (scroller: Locator) => scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
const fromEnd = (scroller: Locator) =>
  scroller.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft);

/** Long enough for a resize, a refit and the scroll events that follow from them. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
  });

/** Drags the split of a hunk in one step, so the left side gets this share of the width. */
async function dragSplit(page: Page, hunk: Locator, share: number) {
  await hunk.scrollIntoViewIfNeeded();
  const box = (await hunk.boundingBox())!;
  const grip = (await hunk.locator(".split-handle").boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * share, grip.y + grip.height / 2);
  await page.mouse.up();
  await expect
    .poll(async () => (await hunk.locator(".split-pane.left").boundingBox())!.width / box.width)
    .toBeCloseTo(share, 1);
}

/** Numbers and marks that moved, are cut off or let code show through, and rows that stop short. */
function rowFaults(scroller: Locator): Promise<string[]> {
  return scroller.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    const faults: string[] = [];
    const edge = el.getBoundingClientRect().left;
    for (const [index, row] of [...el.querySelectorAll(".line")].entries()) {
      if (row.getBoundingClientRect().width < el.scrollWidth - 1) faults.push(`row ${index} is short`);
      let offset = 0;
      for (const cell of row.querySelectorAll(":scope > .gutter, :scope > .mark")) {
        const box = cell.getBoundingClientRect();
        const colour = getComputedStyle(cell).backgroundColor;
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        if (Math.abs(box.left - edge - offset) > 1) faults.push(`row ${index} cell moved`);
        if (colour !== getComputedStyle(row).backgroundColor || colour === "rgba(0, 0, 0, 0)") {
          faults.push(`row ${index} cell is ${colour}`);
        }
        if (top !== cell) faults.push(`row ${index} cell is covered`);
        const text = document.createRange();
        text.selectNodeContents(cell);
        const ink = text.getBoundingClientRect();
        if (cell.textContent && (ink.left < box.left || ink.right > box.right)) {
          faults.push(`row ${index} number ${cell.textContent} is cut off`);
        }
        offset += box.width;
      }
    }
    return faults;
  });
}

/** Points from 3px left to 4px right of a split handle where something else takes the pointer. */
function gripFaults(hunk: Locator): Promise<string[]> {
  return hunk.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    const handle = el.querySelector(".split-handle")!;
    const { left, right } = handle.getBoundingClientRect();
    const faults: string[] = [];
    for (const row of el.querySelectorAll(".split-pane.right > *")) {
      const box = row.getBoundingClientRect();
      for (let x = left - 2.5; x < right + 4; x++) {
        const top = document.elementFromPoint(x, box.top + box.height / 2);
        if (top !== handle) faults.push(`${row.className} at ${x - left}: ${top?.className}`);
      }
    }
    return faults;
  });
}

async function expectPageStill(page: Page) {
  const overflow = await page.evaluate(() =>
    [document.documentElement, document.querySelector("main:not([hidden])")!].map(
      (el) => el.scrollWidth - el.clientWidth,
    ),
  );
  expect(overflow).toEqual([0, 0]);
}

for (const tab of ["guide", "diff"] as const) {
  test(`${tab}: a line number of any length is fully readable`, async ({ page }) => {
    await openTab(page, tab);
    for (const layout of ["unified", "split"] as const) {
      await useLayout(page, layout);
      const panes = page.locator(
        `main:not([hidden]) ${layout === "split" ? ".split-pane" : ".diff"}`,
      );
      for (const number of ["10000", "100000"]) {
        const shown = panes.locator(".gutter").getByText(number, { exact: true });
        await expect(shown.first(), `${layout} has line ${number}`).toBeVisible();
      }
      for (const pane of await panes.all()) expect(await rowFaults(pane)).toEqual([]);
    }
  });

  test(`${tab}: unified code scrolls under its line numbers`, async ({ page }) => {
    await openTab(page, tab);
    await useLayout(page, "unified");
    const hunk = longHunk(page, ".diff");
    await scrollTo(hunk, 100_000);
    expect(await scrollLeft(hunk)).toBeGreaterThan(200);
    expect(await rowFaults(hunk)).toEqual([]);
    await expectPageStill(page);
  });

  test(`${tab}: both split sides scroll together, to the end of the longer one`, async ({ page }) => {
    await openTab(page, tab);
    await useLayout(page, "split");
    const hunk = longHunk(page, ".diff.split");
    const left = hunk.locator(".split-pane.left");
    const right = hunk.locator(".split-pane.right");

    const expectTogether = async () => {
      // The panes are fitted a frame after they are drawn or change size.
      await settle(page);
      expect(Math.abs((await range(left)) - (await range(right)))).toBeLessThanOrEqual(1);
      for (const [from, to] of [
        [left, right],
        [right, left],
      ]) {
        await scrollTo(from, 0);
        await expect.poll(() => scrollLeft(to)).toBe(0);
        await scrollTo(from, 200);
        await expect.poll(() => scrollLeft(to)).toBe(200);
        expect(await scrollLeft(from)).toBe(200);
        // Only the right side has the long line; either side has to reach its end.
        await scrollTo(from, 100_000);
        await expect.poll(() => fromEnd(to)).toBeLessThanOrEqual(1);
        expect(await fromEnd(from)).toBeLessThanOrEqual(1);
        expect(await rowFaults(left)).toEqual([]);
        expect(await rowFaults(right)).toEqual([]);
      }
      await expectPageStill(page);
    };
    await expectTogether();

    // A narrow short side and then a narrow long side.
    for (const share of [0.2, 0.8]) {
      await dragSplit(page, hunk, share);
      await expectTogether();
    }

    await useLayout(page, "unified");
    await useLayout(page, "split");
    await expectTogether();
  });

  test(`${tab}: the whole grab area of the split handle works`, async ({ page }) => {
    await openTab(page, tab);
    await useLayout(page, "split");
    const hunk = longHunk(page, ".diff.split");
    for (const share of [0.5, 0.2, 0.8]) {
      await dragSplit(page, hunk, share);
      for (const left of [0, 200, 100_000]) {
        await scrollTo(hunk.locator(".split-pane.right"), left);
        await settle(page);
        expect(await gripFaults(hunk), `share ${share}, scrolled ${left}`).toEqual([]);
      }
    }
    for (const each of await page.locator("main:not([hidden]) .diff.split").all()) {
      expect(await gripFaults(each)).toEqual([]);
    }

    // The file header still covers the handle that scrolls under it.
    const covering = await hunk.evaluate((el) => {
      const head = el.closest(".file")!.querySelector(".file-head")!;
      const handle = el.querySelector(".split-handle")!;
      const main = el.closest("main")!;
      const middle = (of: Element) => {
        const box = of.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      // The header moves along until it sticks, so this takes a few steps.
      for (let i = 0; i < 5; i++) main.scrollTop += middle(handle) - middle(head);
      const top = document.elementFromPoint(handle.getBoundingClientRect().left + 2, middle(head));
      return {
        // Math.round gives -0 just above the middle, which is not equal to 0.
        apart: Math.abs(Math.round(middle(handle) - middle(head))),
        top: top?.closest(".file-head, .split-handle")?.className ?? top?.className,
      };
    });
    expect(covering).toEqual({ apart: 0, top: "file-head" });
  });

  test(`${tab}: a split hunk keeps its place when it is hidden or resized`, async ({ page }) => {
    const other = tab === "guide" ? "diff" : "guide";
    const show = (name: string) => page.locator(`[role="tab"][data-tab="${name}"]`).click();
    await openTab(page, other);
    await useLayout(page, "split");
    await show(tab);
    await useLayout(page, "split");
    const hunk = longHunk(page, ".diff.split");
    const left = hunk.locator(".split-pane.left");
    const right = hunk.locator(".split-pane.right");

    const toggleFile = () => longHunk(page, ".file").locator("[data-toggle-path]").click();
    const toggleUnchanged = async () => {
      await page.locator("[data-display-menu] summary").click();
      await page.locator("[data-hide-unchanged]").click();
      await page.locator("[data-display-menu] summary").click();
    };
    const resize = (width: number) => page.setViewportSize({ width, height: 720 });
    const away = (change: () => Promise<void>) => async () => {
      await show(other);
      await settle(page);
      await change();
      await show(tab);
    };
    const collapse = async () => {
      await toggleFile();
      await expect(hunk).toBeHidden();
      await settle(page);
      await toggleFile();
    };
    const nothing = async () => {};
    const steps: Record<string, (() => Promise<void>)[]> = {
      "the other tab and back": [away(nothing)],
      "collapse and expand": [collapse],
      "wide short side, wide long side, even": [0.8, 0.2, 0.5].map(
        (share) => () => dragSplit(page, hunk, share),
      ),
      "narrow window and back": [1000, 1280].map((width) => () => resize(width)),
      "split moved on the other tab": [0.8, 0.2, 0.5].map((share) =>
        away(() => dragSplit(page, hunk, share)),
      ),
      "window resized on the other tab": [1000, 1280].map((width) => away(() => resize(width))),
      "unchanged lines hidden and back": [toggleUnchanged, toggleUnchanged],
    };
    const faults: string[] = [];
    await settle(page);
    for (const [name, moves] of Object.entries(steps)) {
      for (const [side, start] of [
        [left, 400],
        [right, 100_000],
      ] as const) {
        await scrollTo(side, start);
        await settle(page);
        for (const [i, move] of moves.entries()) {
          const before = await scrollLeft(right);
          expect(before).toBeGreaterThan(200);
          await move();
          await settle(page);
          const kept = Math.min(before, await range(right));
          const at = [await scrollLeft(left), await scrollLeft(right)];
          if (at.some((place) => Math.abs(place - kept) > 1)) {
            faults.push(`${name}, move ${i}: from ${before} to ${at}, not ${kept}`);
          }
        }
      }
    }
    expect(faults).toEqual([]);
  });
}

test("the file list follows the pointer at once when it is resized", async ({ page }) => {
  await openTab(page, "diff");
  const nav = page.locator('nav[aria-label="Files"]');
  const grip = (await nav.locator(".col-handle").boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, 300);
  await page.mouse.down();
  await page.mouse.move(400, 300);
  // No waiting here: an animation would still be on its way.
  expect((await nav.boundingBox())!.width).toBe(400);
  await page.mouse.up();
});

test("scrolling stops at the end without a bounce, and over code it still moves the page", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 400 });
  await openTab(page, "diff");
  await useLayout(page, "split");
  const main = page.locator("main:not([hidden])");
  const pane = longHunk(page, ".diff.split").locator(".split-pane.right");
  await expect(main).toHaveCSS("overscroll-behavior-y", "none");
  await expect(pane).toHaveCSS("overscroll-behavior-x", "none");

  await pane.scrollIntoViewIfNeeded();
  const box = (await pane.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(5000, 0);
  await expect.poll(() => fromEnd(pane)).toBeLessThan(2);
  const top = await main.evaluate((el) => el.scrollTop);
  await page.mouse.wheel(0, top > 60 ? -60 : 60);
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).not.toBe(top);
});
