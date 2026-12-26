import { expect, type Page } from "@playwright/test";

export async function openHome(page: Page) {
  await page.goto("/");
  await expect(page.locator(".home-card").first()).toBeVisible();
  // Both stubs exit with 1, so both providers show as signed out.
  await expect(page.locator('p[data-connection="github"]')).toContainText("gh auth login");
  await expect(page.locator('p[data-connection="azure-devops"]')).toContainText("az login");
  await expect(page.locator("[data-signed-out]")).toHaveCount(2);
}
