// What only real layout can show: a chapter link lands on the file, also from the hidden Guide.
import { expect, test, type Page } from "@playwright/test";
import { openTab } from "./open-tab.ts";

const PATH = "src/checkout/totals/rounding.ts";

/** How far the file's top is below the top of the Guide, once layout has settled. */
const fromTop = (page: Page, chapter: string) =>
  page.evaluate(
    async ([section, path]) => {
      // The columns change width over 180ms when the tab changes.
      await new Promise((done) => setTimeout(done, 500));
      const file = document.querySelector(`#section-${section} .file.stage[data-path="${path}"]`)!;
      const main = file.closest("main")!;
      return file.getBoundingClientRect().top - main.getBoundingClientRect().top;
    },
    [chapter, PATH],
  );

const link = (page: Page, file: string, title: string) =>
  page.locator(`main:not([hidden]) ${file}[data-path="${PATH}"] .file-head .also a[title="${title}"]`);

test("diff: a chapter link opens Guide at the file in that chapter", async ({ page }) => {
  await openTab(page, "diff");
  await link(page, ".file", "Release the change").click();
  await expect(page.locator("#app")).toHaveAttribute("data-tab", "guide");
  const top = await fromTop(page, "release");
  expect(top).toBeGreaterThanOrEqual(-1);
  expect(top).toBeLessThan(80);
});

test("guide: a chapter link scrolls to the file and leaves it open", async ({ page }) => {
  await openTab(page, "guide");
  await link(page, "#section-rounding .file", "Release the change").click();
  const top = await fromTop(page, "release");
  expect(top).toBeGreaterThanOrEqual(-1);
  expect(top).toBeLessThan(80);
  await expect(page.locator("main:not([hidden]) .file[data-collapsed='true']")).toHaveCount(0);
});

test("guide: a chapter link in a hidden lines row scrolls to the file in that chapter", async ({ page }) => {
  await openTab(page, "guide");
  for (const [from, to, title] of [
    ["rounding", "release", "Release the change"],
    ["release", "rounding", "Round half even at the till"],
  ]) {
    const file = page.locator(`#section-${from} .file[data-path="${PATH}"]`);
    await file.locator(`.hunk-header a[title="${title}"]`).click();
    const top = await fromTop(page, to);
    expect(top, title).toBeGreaterThanOrEqual(-1);
    expect(top, title).toBeLessThan(80);
  }
});

test("a narrow window puts the chapters under the path", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 720 });
  await openTab(page, "guide");
  const head = page.locator(`#section-rounding .file[data-path="${PATH}"] .file-head`);
  const path = (await head.locator(".file-title").boundingBox())!;
  const also = (await head.locator(".also").boundingBox())!;
  expect(also.y).toBeGreaterThanOrEqual(path.y + path.height - 1);
  expect(await head.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

/** The headers that name chapters, each with what is wrong with its layout. */
const headers = (page: Page) =>
  page.locator("main:not([hidden]) .file-head:has(.also)").evaluateAll((all) =>
    all.map((head) => {
      head.scrollIntoView({ block: "center" });
      const faults: string[] = [];
      const box = (el: Element) => el.getBoundingClientRect();
      const outer = box(head);
      const parts = [".chevron", ".chevron + *", ".also", ".stats", ".viewed"]
        .map((name) => ({ name, el: head.querySelector(name) }))
        .flatMap(({ name, el }) => (el ? [{ name, el, at: box(el) }] : []));
      parts.forEach(({ name, at }, i) => {
        if (at.left < outer.left || at.right > outer.right || at.top < outer.top || at.bottom > outer.bottom) {
          faults.push(`${name} is outside the header`);
        }
        for (const next of parts.slice(i + 1)) {
          const apart =
            at.right <= next.at.left || next.at.right <= at.left || at.bottom <= next.at.top || next.at.bottom <= at.top;
          if (!apart) faults.push(`${name} overlaps ${next.name}`);
        }
      });
      for (const control of head.querySelectorAll(".chevron, .viewed input")) {
        const at = box(control);
        const hit = document.elementFromPoint((at.left + at.right) / 2, (at.top + at.bottom) / 2);
        if (hit !== control) faults.push(`${control.tagName} cannot be clicked`);
      }
      const counts = [...head.querySelectorAll(".stats > *")];
      if (new Set(counts.map((el) => box(el).top)).size > 1) faults.push("the counts are on two lines");
      const fromRight = Math.round(outer.right - box(head.querySelector(".viewed")!).right);
      if (fromRight !== 12) faults.push(`the checkbox ends ${fromRight}px from the right`);
      return { path: head.closest<HTMLElement>(".file")!.dataset.path, counts: counts.length > 0, faults };
    }),
  );

for (const [tab, width, list] of [
  ["guide", 1280],
  ["guide", 1000],
  ["guide", 600],
  ["guide", 360],
  ["guide", 320],
  ["diff", 1280],
  ["diff", 1000],
  ["diff", 905, 520],
  ["diff", 600],
  ["diff", 360],
] as const) {
  const where = `${width}px${list ? ` with a file list of ${list}px` : ""}`;
  test(`${tab}: a header with chapters keeps its parts in place at ${where}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    if (list) {
      await page.addInitScript(
        (sidebar) => localStorage.setItem("guided-pr-review-rails", JSON.stringify({ sidebar })),
        list,
      );
    }
    for (const review of ["guide", "manyChapters"] as const) {
      await openTab(page, tab, review);
      const heads = await headers(page);
      expect(heads.filter((head) => head.faults.length), review).toEqual([]);
      expect(heads).toContainEqual({ path: PATH, counts: true, faults: [] });
      expect(heads).toContainEqual({ path: "package-lock.json", counts: false, faults: [] });
    }
  });
}
