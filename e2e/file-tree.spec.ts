// What only real layout can show: the dots at the left edge, and the names and counts in the file tree.
import { expect, test } from "@playwright/test";
import { openTab } from "./open-tab.ts";

test("the dots show on Guide only", async ({ page }) => {
  await openTab(page, "guide");
  const dot = page.locator(".toc-tick").first();
  await expect(dot).toBeVisible();
  await page.locator('[role="tab"][data-tab="diff"]').click();
  await expect(page.locator(".toc-anchor")).toBeHidden();
  await page.locator('[role="tab"][data-tab="guide"]').click();
  await expect(dot).toBeVisible();
});

const NESTED = "src/checkout/totals/rounding.ts";
const ROOT = "package.json";

for (const { what, path, width, depth } of [
  { what: "a nested file in the narrowest tree", path: NESTED, width: 160 },
  { what: "a root file in the narrowest tree", path: ROOT, width: 160 },
  { what: "a deeply nested file in the narrowest tree", path: NESTED, width: 160, depth: 8 },
  { what: "a deeply nested file at the usual width", path: NESTED, width: 280, depth: 6 },
]) {
  test(`the line counts stay readable beside ${what}`, async ({ page }) => {
    await openTab(page, "diff");
    const nav = page.locator('nav[aria-label="Files"]');
    const handle = (await nav.locator(".col-handle").boundingBox())!;
    await page.mouse.move(handle.x + 3, 300);
    await page.mouse.down();
    await page.mouse.move(width, 300);
    await page.mouse.up();
    await expect.poll(async () => (await nav.boundingBox())!.width).toBe(width);

    const faults = await nav.locator(`.tree-file[data-path="${path}"]`).evaluate((row, level) => {
      // The seed has no folder this deep, no long name and no large count, so they are set here.
      if (level) (row as HTMLElement).style.setProperty("--tree-depth", `${level}`);
      const name = row.querySelector(".file-link-name")!;
      const stats = row.querySelector(".stats")!;
      /** The right edge of the text as drawn: what a box on the way up clips does not count. */
      const drawnRight = () => {
        const edges = [0];
        const texts = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          const range = document.createRange();
          range.selectNodeContents(text);
          let right = range.getBoundingClientRect().right;
          for (let box = text.parentElement!; box !== row; box = box.parentElement!) {
            if (getComputedStyle(box).overflowX === "visible") continue;
            right = Math.min(right, box.getBoundingClientRect().right);
          }
          edges.push(right);
        }
        return Math.max(...edges);
      };
      const found: string[] = [];
      const check = (label: string) => {
        for (const [added, deleted] of [
          ["+12", "−34"],
          ["+1234", "−567"],
        ]) {
          stats.querySelector(".add")!.textContent = added;
          stats.querySelector(".del")!.textContent = deleted;
          const box = stats.getBoundingClientRect();
          const edge = row.getBoundingClientRect();
          const over = Math.round(drawnRight() - box.left);
          const out = Math.round(Math.max(box.right - edge.right, edge.left - box.left));
          if (over > 0) found.push(`${label}: ${over}px over ${added} ${deleted}`);
          if (out > 0) found.push(`${label}: ${added} ${deleted} is ${out}px outside the row`);
        }
      };
      check("own name");
      name.textContent = `${"a-very-long-module-name-".repeat(6)}.ts`;
      check("long name");
      return found;
    }, depth);
    expect(faults).toEqual([]);
  });
}

test("a file in the tree is announced with its whole name", async ({ page }) => {
  await openTab(page, "diff");
  const nav = page.locator('nav[aria-label="Files"]');
  await expect(nav.locator(`[data-path="${NESTED}"]`)).toHaveAccessibleName("rounding.ts +6 −3");
  await expect(nav.locator(`[data-path="${ROOT}"]`)).toHaveAccessibleName("package.json +1 −1");
});
