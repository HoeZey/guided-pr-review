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

export async function useLayout(page: Page, layout: "unified" | "split") {
  const split = page.locator("main:not([hidden]) .diff.split");
  if ((await split.count()) > 0 !== (layout === "split")) await page.keyboard.press("ControlOrMeta+b");
  if (layout === "split") await expect(split.first()).toBeVisible();
  else await expect(split).toHaveCount(0);
}
