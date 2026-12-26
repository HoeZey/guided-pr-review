// What only real layout can show: parts that belong together start at the same place.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openHome } from "./open-home.ts";
import { openTab } from "./open-tab.ts";

/** Where the text of an element starts, past its own border and padding. */
const textStart = (part: Locator) =>
  part.evaluate((el) => {
    const style = getComputedStyle(el);
    return (
      el.getBoundingClientRect().left +
      parseFloat(style.borderLeftWidth) +
      parseFloat(style.paddingLeft)
    );
  });

const left = async (part: Locator) => (await part.boundingBox())!.x;

async function openAddMenu(page: Page) {
  await page.locator("[data-open-repositories]").click();
  await page.locator('[data-open-repo-menu="github"]').click();
  await expect(page.locator(".repo-menu")).toBeVisible();
}

test("the add menu starts its rows and its empty line under the filter text", async ({ page }) => {
  let names: string[] = [];
  await page.route("**/api/repositories/search*", (route) =>
    route.fulfill({
      json: {
        repositories: names.map((name) => ({
          provider: "github",
          host: "github.com",
          owner: "example-org",
          name,
        })),
      },
    }),
  );
  const menu = page.locator(".repo-menu");
  const look = async (part: Locator) => ({
    start: await textStart(part),
    height: (await part.boundingBox())!.height,
    size: await part.evaluate((el) => getComputedStyle(el).fontSize),
  });

  await openHome(page);
  await openAddMenu(page);
  const empty = await look(menu.getByText("No repositories"));
  expect(empty.start).toBe(await textStart(menu.locator("input")));

  names = ["harbour"];
  await openHome(page);
  await openAddMenu(page);
  expect(await look(menu.locator("[data-add-repository]"))).toEqual(empty);
});

test("every group on Home has the same space between its title and its cards", async ({ page }) => {
  await openHome(page);
  await page.locator(".is-archived summary").click();
  await expect(page.locator(".is-archived .home-card").first()).toBeVisible();
  const spaces = await page.locator(".home-group").evaluateAll((groups) =>
    groups.map((group) => {
      const title = group.querySelector("summary")!.getBoundingClientRect();
      return Math.round(group.querySelector(".home-grid")!.getBoundingClientRect().top - title.bottom);
    }),
  );
  expect(spaces.length).toBeGreaterThan(2);
  expect([...new Set(spaces)]).toEqual([10]);
});

test("the file tree starts a folder and a file at one depth at the same place", async ({ page }) => {
  await openTab(page, "diff");
  const nav = page.locator('nav[aria-label="Files"]');
  // Both are in src/checkout.
  const folder = await left(nav.locator('[data-tree-dir="src/checkout/totals"] .tree-dir-name'));
  expect(await left(nav.locator('[data-path="src/checkout/invoice.py"] .file-link-name'))).toBe(folder);
});

test("in a narrow window Guide, the empty Guide and Diff start under the tabs", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  const main = page.locator("main:not([hidden])");
  const firstTab = page.getByRole("tab").first();

  await openTab(page, "guide");
  const edge = await left(firstTab);
  expect(await left(main.locator(".guide-opening h2"))).toBe(edge);
  expect(await left(main.locator(".file").first())).toBe(edge);

  await openTab(page, "guide", "noGuide");
  expect(await left(main.locator(".outcome-empty h2"))).toBe(edge);

  await openTab(page, "diff");
  expect(await left(page.locator(".tree-filter input"))).toBe(edge);
  expect(await left(main.locator(".file").first())).toBe(edge);
});

test("in a narrow window nothing covers the warning about an outdated guide", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  for (const tab of ["guide", "diff"] as const) {
    await openTab(page, tab, "outdated");
    const banner = page.locator(".review-banner");
    const covered = await banner.evaluate((el) => {
      const { left, top, bottom } = el.getBoundingClientRect();
      return [top + 2, bottom - 2].filter(
        (y) => !el.contains(document.elementFromPoint(left + 20, y)),
      );
    });
    expect(covered, tab).toEqual([]);
  }
});
