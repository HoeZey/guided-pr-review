import { expect, test } from "@playwright/test";

test("Home search sits in the header, opens the merged group for a match and gives it back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  // The notices come from the browser, so the page has hydrated once they show.
  await expect(page.locator("[data-signed-out]")).toHaveCount(2);

  const field = page.getByRole("searchbox", { name: "Search pull requests" });
  const merged = page.locator(".home-group.is-archived");
  const box = (await field.boundingBox())!;
  const bar = (await page.locator(".header-bar").boundingBox())!;
  const title = (await page.locator(".header-left").boundingBox())!;
  const actions = (await page.locator(".header-actions").boundingBox())!;
  expect([box.width, box.height]).toEqual([380, 34]);
  expect(box.x - (title.x + title.width)).toBeCloseTo(40);
  // The bar's bottom border puts its middle half a pixel below the field's.
  expect(Math.abs(box.y + box.height / 2 - (bar.y + bar.height / 2))).toBeLessThanOrEqual(0.5);
  expect(box.x + box.width).toBeLessThan(actions.x);

  await expect(merged).not.toHaveAttribute("open");
  await field.fill("ledger-api 790");
  await expect(page.locator(".home-card:visible .home-card-title")).toHaveText([
    "Remove the old export",
  ]);
  await expect(merged).toHaveAttribute("open");

  await field.press("Escape");
  await expect(field).toHaveValue("");
  await expect(merged).not.toHaveAttribute("open");
  expect(await page.evaluate(() => localStorage.getItem("guided-pr-review-home-groups") ?? "")).not.toContain(
    "archived",
  );

  // Escape during a composition cancels the accent, not the search.
  await field.fill("ledger");
  const input = await page.context().newCDPSession(page);
  await input.send("Input.imeSetComposition", { text: "\u00b4", selectionStart: 1, selectionEnd: 1 });
  await expect(field).toHaveValue("ledger\u00b4");
  await field.press("Escape");
  await expect(field).toHaveValue("ledger\u00b4");
  await input.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
  await expect(field).toHaveValue("ledger");
  await field.press("Escape");
  await expect(field).toHaveValue("");

  await field.fill("zebra");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");

  // On a narrow screen the field takes what the other header controls leave.
  await page.setViewportSize({ width: 375, height: 720 });
  const narrow = (await field.boundingBox())!;
  const narrowTitle = (await page.locator(".header-left").boundingBox())!;
  expect(narrow.x - (narrowTitle.x + narrowTitle.width)).toBeCloseTo(12);
  const narrowActions = (await page.locator(".header-actions").boundingBox())!;
  expect(narrow.width).toBeGreaterThan(80);
  expect(narrow.x + narrow.width).toBeLessThan(narrowActions.x);
  expect(narrowActions.x + narrowActions.width).toBeLessThanOrEqual(375);
});
