// The Diff skips the code of files that are off screen. Only real layout can show that this
// leaves every file as high as it is with its code drawn, so nothing jumps while scrolling.
import { expect, test } from "@playwright/test";
import { openTab } from "./open-tab.ts";
import { useLayout } from "./use-layout.ts";

for (const layout of ["unified", "split"] as const) {
  test(`${layout}: a file that is off screen is skipped and keeps its height`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 200 });
    await openTab(page, "diff");
    await useLayout(page, layout);
    await page.reload();
    await expect(page.locator("main:not([hidden]) .code span[style]").first()).toBeVisible();

    const heights = await page.evaluate(() => {
      const bodies = [...document.querySelectorAll<HTMLElement>("main:not([hidden]) .file-body")]
        .filter((body) => body.querySelector(".line"));
      const skipped = bodies.filter(
        (body) => !body.querySelector(".line")!.checkVisibility({ contentVisibilityAuto: true }),
      );
      const before = skipped.map((body) => body.getBoundingClientRect().height);
      for (const body of bodies) body.style.contentVisibility = "visible";
      return { before, after: skipped.map((body) => body.getBoundingClientRect().height) };
    });
    expect(heights.before.length).toBeGreaterThan(0);
    expect(heights.before).toEqual(heights.after);
  });

  test(`${layout}: a click in the file tree lands on a file that was skipped`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 200 });
    await openTab(page, "diff");
    await useLayout(page, layout);
    const files = page.locator("main:not([hidden]) .file:has(.line)");
    const path = await files.last().getAttribute("data-path");
    await page.locator(`nav:not([hidden]) .tree-file[title="${path}"]`).click();
    const offset = () =>
      files.last().evaluate((el) => {
        const main = el.closest("main")!;
        const atEnd = main.scrollTop + main.clientHeight >= main.scrollHeight - 1;
        return atEnd ? 0 : el.getBoundingClientRect().top - main.getBoundingClientRect().top;
      });
    await expect.poll(async () => Math.abs(await offset())).toBeLessThan(20);
    await expect(files.last().locator(".line").first()).toBeInViewport();
  });
}
