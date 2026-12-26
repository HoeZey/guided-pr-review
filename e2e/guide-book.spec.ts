import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { openHome } from "./open-home.ts";
import { openTab } from "./open-tab.ts";

// Lets the stylesheet below draw a scrollbar that takes room, as one does with a mouse.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const LIGHTHOUSE = "/guided-pr-review https://github.com/example-org/lighthouse/pull/7";
const LEDGER =
  "/guided-pr-review https://dev.azure.com/fabrikam/Widgets/_git/ledger-api/pullrequest/812";

const openOutdatedGuide = (page: Page) => openTab(page, "guide", "outdated");

const BOOKS = [
  { where: "grey book on Home", status: "grey", prompt: LIGHTHOUSE, open: openHome },
  { where: "yellow book on Home", status: "yellow", prompt: LEDGER, open: openHome },
  {
    where: "yellow book in the Guide opening",
    status: "yellow",
    prompt: LEDGER,
    open: openOutdatedGuide,
  },
];

const readClipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

/** So a prompt that an earlier copy left there cannot pass for this one. */
const emptyClipboard = (page: Page) =>
  page.evaluate(() =>
    navigator.clipboard.write([
      new ClipboardItem({ "text/plain": new Blob(["empty"], { type: "text/plain" }) }),
    ]),
  );

const allowClipboard = (context: BrowserContext) =>
  context.grantPermissions(["clipboard-read", "clipboard-write"]);

/** Every part of the element is inside the window, and nothing is drawn over it. */
async function expectWhole(target: Locator) {
  // Not 1: a scrolled page can put the box a fraction of a pixel past the edge.
  await expect(target).toBeInViewport({ ratio: 0.99 });
  const covered = await target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const over = new Set<string>();
    // The corners are round, so stay a little inside the box.
    for (let x = box.left + 3; x <= box.right - 3; x += 5) {
      for (let y = box.top + 3; y <= box.bottom - 3; y += 5) {
        const top = document.elementFromPoint(x, y);
        if (!top || !el.contains(top)) over.add(`${top?.tagName}.${top?.className}`);
      }
    }
    return [...over];
  });
  expect(covered).toEqual([]);
}

async function expectSelectable(page: Page, text: Locator, prompt: string) {
  await emptyClipboard(page);
  await text.click();
  expect(await page.evaluate(() => getSelection()!.toString())).toBe(prompt);
  await page.keyboard.press("ControlOrMeta+c");
  await expect.poll(() => readClipboard(page)).toBe(prompt);
}

for (const { where, status, prompt, open } of BOOKS) {
  // Home can show a second grey book, on the older review of reopen.spec.ts.
  const bookOf = (page: Page) =>
    page.locator(`main:not([hidden]) button[data-guide-book="${status}"]`).first();

  test(`a click on the ${where} copies the prompt and stays there`, async ({ page, context }) => {
    await allowClipboard(context);
    await open(page);
    await emptyClipboard(page);
    const url = page.url();
    await bookOf(page).click();
    const said = page.getByRole("status").filter({ hasText: "Copied" });
    await expectWhole(said);
    expect(await readClipboard(page)).toBe(prompt);
    await expect(page.locator("[data-prompt-text]")).toHaveCount(0);
    expect(page.url()).toBe(url);
  });

  test(`a refused prompt of the ${where} is in view and can be selected`, async ({
    page,
    context,
  }) => {
    await allowClipboard(context);
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () =>
        Promise.reject(new DOMException("Write permission denied.", "NotAllowedError"));
    });
    // In the low window the book sits at the bottom edge, so the prompt starts below it.
    for (const height of [720, 300]) {
      for (const width of [1280, 320]) {
        await test.step(`${width} by ${height}`, async () => {
          await page.setViewportSize({ width, height });
          await open(page);
          await page.addStyleTag({
            content: `main::-webkit-scrollbar { width: 15px; }
              /* The strip lets the pointer through, which would hide it from expectWhole. */
              main::before { pointer-events: auto !important; }`,
          });
          const url = page.url();
          await bookOf(page).evaluate((el) => el.scrollIntoView({ block: "end" }));
          await bookOf(page).click();
          // First, because the word leaves after a moment.
          await expectWhole(page.getByRole("status").filter({ hasText: "Could not copy" }));
          const shown = page.locator("[data-prompt-text]");
          await expect(shown).toHaveText(prompt);
          await expectWhole(shown);
          const main = page.locator("main:not([hidden])");
          expect(await main.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
          await expectSelectable(page, shown, prompt);
          await shown.evaluate((el) => el.scrollIntoView({ block: "start" }));
          await expectWhole(shown);
          expect(page.url()).toBe(url);
        });
      }
    }
  });
}

test("the Guide tab without a guide shows the prompt to copy or select", async ({
  page,
  context,
}) => {
  await allowClipboard(context);
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await openTab(page, "guide", "noGuide");
    const empty = page.locator(".outcome-empty");
    await expectWhole(empty.locator("code"));
    await expectSelectable(page, empty.locator("code"), LIGHTHOUSE);
    await emptyClipboard(page);
    await empty.getByRole("button", { name: "Copy prompt" }).click();
    await expectWhole(empty.getByRole("status").filter({ hasText: "Copied" }));
    expect(await readClipboard(page)).toBe(LIGHTHOUSE);
  }
});
