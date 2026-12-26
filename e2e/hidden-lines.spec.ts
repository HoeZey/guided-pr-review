// What only real layout can show: the row for hidden lines, level with the code around it.
import { expect, test, type Page } from "@playwright/test";
import { openTab } from "./open-tab.ts";
import { useLayout } from "./use-layout.ts";

const LAYOUTS = ["unified", "split"] as const;

const hiddenRows = (page: Page) => page.locator("main:not([hidden]) .hunk-header");

/** How far each row's sentence starts from the code, with the file's own, short and long line numbers. */
const fromCode = (page: Page) =>
  hiddenRows(page).evaluateAll(async (rows) => {
    await document.fonts.ready;
    return rows.flatMap((row) => {
      const body = row.closest<HTMLElement>(".file-body")!;
      const own = body.style.getPropertyValue("--line-digits");
      const found = [own, "1", "9"].map((digits) => {
        body.style.setProperty("--line-digits", digits);
        const text = document.createRange();
        text.selectNodeContents(row.firstElementChild!);
        const code = body.querySelector(".line .code")!.getBoundingClientRect().left;
        return { digits, off: Math.round(text.getBoundingClientRect().left - code) };
      });
      body.style.setProperty("--line-digits", own);
      return found;
    });
  });

for (const tab of ["guide", "diff"] as const) {
  test(`${tab}: a hidden lines row has the mockup's type and starts where the code starts`, async ({ page }) => {
    await openTab(page, tab);
    for (const layout of LAYOUTS) {
      await useLayout(page, layout);
      const sentence = hiddenRows(page).locator("> :first-child").first();
      await expect(sentence).toHaveCSS("font", /^500 13px \/ 18px "Atkinson Hyperlegible Next"/);
      const place = hiddenRows(page).locator(".place").first();
      await expect(place).toHaveCSS("font-family", /^"Atkinson Hyperlegible Mono"/);
      await expect(place).toHaveCSS("font-size", "12.5px");

      const starts = await fromCode(page);
      // The seed has files with five and six digits.
      expect(new Set(starts.map((row) => row.digits)), layout).toEqual(new Set(["1", "5", "6", "9"]));
      expect(starts.filter((row) => row.off !== 0), layout).toEqual([]);
    }
  });

  test(`${tab}: a hidden lines row wraps inside the file in a narrow window`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 720 });
    await openTab(page, tab);
    for (const layout of LAYOUTS) {
      await useLayout(page, layout);
      const faults = await hiddenRows(page).evaluateAll((rows) =>
        rows.flatMap((row, i) => {
          // The seed has no name this long and no row with this many chapters.
          const sentence = row.firstElementChild!;
          sentence.textContent = "9,999 lines hidden, with changes from chapters 1, 2, 3, 4, 5, 6, 7, 8, 9 and 10";
          const place = row.querySelector(".place") ?? row.appendChild(document.createElement("span"));
          place.className = "place";
          place.textContent = `function ${"aNameThatDoesNotEnd".repeat(8)}`;
          const body = row.closest(".file-body")!;
          const edge = row.getBoundingClientRect().right;
          const found: string[] = [];
          if (body.scrollWidth > body.clientWidth) found.push(`row ${i} widens the file`);
          for (const part of [sentence, place]) {
            const text = document.createRange();
            text.selectNodeContents(part);
            if (text.getBoundingClientRect().right > edge) found.push(`row ${i} ${part.className} is cut off`);
          }
          return found;
        }),
      );
      expect(faults, layout).toEqual([]);
    }
  });
}
