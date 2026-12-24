import { expect, type Page } from "@playwright/test";
import { SEED_REVIEWS } from "./seed.ts";

export async function openTab(
  page: Page,
  tab: "guide" | "diff",
  review: keyof typeof SEED_REVIEWS = "guide",
) {
  await page.goto(`/reviews/${SEED_REVIEWS[review]}`);
  await expect(page.locator("#app")).toHaveClass(/rails-ready/);
  await page.locator(`[role="tab"][data-tab="${tab}"]`).click();
  await expect(page.locator("#app")).toHaveAttribute("data-tab", tab);
  const drawn = review === "noGuide" && tab === "guide" ? ".outcome-empty" : ".code span[style]";
  await expect(page.locator(`main:not([hidden]) ${drawn}`).first()).toBeVisible();
}
