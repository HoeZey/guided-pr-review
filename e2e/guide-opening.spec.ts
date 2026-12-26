import { expect, test } from "@playwright/test";
import { SEED_REVIEWS } from "./seed.ts";

test("the opening section and the explanation column have the mockup's sizes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/reviews/${SEED_REVIEWS.guide}`);
  await expect(page.locator("#app")).toHaveClass(/rails-ready/);
  await expect(page.locator(".guide-opening h2")).toHaveCSS("font-size", "36px");
  await expect(page.locator(".opening-facts")).toHaveCSS("font-size", "15px");

  const aside = page.locator(".guide-aside").first();
  const stage = page.locator(".guide-stage").first();
  expect((await aside.boundingBox())!.width).toBe(340);
  await expect(aside.locator("h2")).toHaveCSS("font-size", "24px");
  await expect(aside.locator(".guide-why")).toHaveCSS("font-size", "16px");
  await expect(aside.locator(".guide-why")).toHaveCSS("line-height", "24.32px");
  const left = (await aside.boundingBox())!;
  expect((await stage.boundingBox())!.x - (left.x + left.width)).toBe(36);

  // The first file stays current below the opening section.
  const current = page.locator('.file-pill[aria-current="true"]').first();
  const first = await page.locator(".file-pill").first().getAttribute("data-path");
  await page.locator("main:not([hidden])").evaluate((main) => main.dispatchEvent(new Event("scroll")));
  await expect(current).toHaveAttribute("data-path", first!);

  await page.setViewportSize({ width: 800, height: 900 });
  await expect
    .poll(async () => {
      const above = (await aside.boundingBox())!;
      return (await stage.boundingBox())!.y >= above.y + above.height;
    })
    .toBe(true);
});

for (const width of [901, 1024, 1181, 1440]) {
  test(`the dots leave the explanation column to the pointer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await page.goto(`/reviews/${SEED_REVIEWS.guide}`);
    await expect(page.locator("#app")).toHaveClass(/rails-ready/);
    const panel = page.locator(".toc-panel");
    const dot = page.locator(".toc-tick").nth(1);
    // The overview opens over all but the left edge of the dots.
    const edge = (await dot.boundingBox())!;
    await page.mouse.move(edge.x + 1, edge.y + edge.height / 2);
    await expect(panel).toHaveCSS("opacity", "1");
    await page.mouse.click(edge.x + 1, edge.y + edge.height / 2);
    await expect(dot).toHaveAttribute("aria-current", "true");

    // Bring a file link level with the dots, then use its first pixels.
    const link = page.locator(".file-pill").nth(1);
    const dots = (await page.locator(".toc-hotzone").boundingBox())!;
    await link.evaluate((el, middle) => {
      const main = el.closest("main")!;
      main.scrollTop = 0;
      const box = el.getBoundingClientRect();
      main.scrollTop = box.top + box.height / 2 - middle;
    }, dots.y + dots.height / 2);
    const box = (await link.boundingBox())!;
    const [x, y] = [box.x + 1, box.y + box.height / 2];
    expect(y).toBeGreaterThan(dots.y);
    expect(y).toBeLessThan(dots.y + dots.height);
    expect(
      await link.evaluate((el, at) => el.contains(document.elementFromPoint(at[0], at[1])), [x, y]),
    ).toBe(true);
    await expect(link).toHaveAttribute("aria-current", "false");
    await page.mouse.click(x, y);
    await expect(link).toHaveAttribute("aria-current", "true");
    await expect(panel).toHaveCSS("opacity", "0");
  });
}
