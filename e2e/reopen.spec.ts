import { expect, test, type Page } from "@playwright/test";
import { openHome } from "./open-home.ts";
import { SEED_REVIEWS } from "./seed.ts";

const REVIEW = SEED_REVIEWS.guideLater;

/** What the coding agent does: one chapter for the whole change. */
async function writeGuide(page: Page, title: string) {
  const response = await page.request.post("/mcp", {
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "chapter_review",
        arguments: {
          id: REVIEW,
          sourceCommit: "a".repeat(40),
          chapters: [{ title, why: "The client retries.", refs: [{ path: "src/settings.ts" }] }],
        },
      },
    },
  });
  expect((await response.json()).result?.structuredContent).toEqual({ id: REVIEW });
}

test("a review opened again shows the guide written since the last visit", async ({ page }) => {
  const card = page.locator(`[data-open-review="${REVIEW}"]`);
  const guide = page.locator("main:not([hidden])");
  const chapter = guide.locator(".guide-aside h2");

  await openHome(page);
  await card.click();
  await page.locator('[role="tab"][data-tab="guide"]').click();
  await expect(guide.getByRole("heading", { name: "No guide" })).toBeVisible();

  await page.getByRole("link", { name: "Back to Home" }).click();
  await expect(card).toBeVisible();
  await writeGuide(page, "Retry three times");
  await card.click();
  await expect(chapter).toHaveText("Retry three times");

  // The pointer rests on the card while the agent writes. Give the page time to load ahead of the click.
  await page.goBack();
  await card.hover();
  await page.waitForTimeout(500);
  await writeGuide(page, "Retry, then give up");
  await card.click();
  await expect(chapter).toHaveText("Retry, then give up");
});
