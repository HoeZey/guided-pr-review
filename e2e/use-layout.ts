import { expect, type Page } from "@playwright/test";

export async function useLayout(page: Page, layout: "unified" | "split") {
  const split = page.locator("main:not([hidden]) .diff.split");
  if ((await split.count()) > 0 !== (layout === "split")) await page.keyboard.press("ControlOrMeta+b");
  if (layout === "split") await expect(split.first()).toBeVisible();
  else await expect(split).toHaveCount(0);
}
