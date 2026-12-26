import { expect, test, type Locator, type Page } from "@playwright/test";

const CARD = ".home-card:visible";

/** The same part has the same right edge on every card that shows it. */
async function expectLinedUp(
  page: Page,
  size: string,
  // A local card has no host link, and its book still sits in the same column.
  parts = [".home-card-size .add", ".home-card-size .del", ".guide-book"],
) {
  for (const selector of parts) {
    const found = await page
      .locator(`${CARD} ${selector}`)
      .evaluateAll((parts) => parts.map((el) => Math.round(el.getBoundingClientRect().right)));
    expect(found.length, `${size}: ${selector}`).toBeGreaterThan(1);
    expect([...new Set(found)], `${size}: ${selector}`).toHaveLength(1);
  }
}

/** The space between the title, the two numbers and the book of one card. */
const gaps = (card: Locator) =>
  card.evaluate((el) => {
    const boxes = [".home-card-open", ".add", ".del", ".guide-book"].map((selector) =>
      el.querySelector(selector)!.getBoundingClientRect(),
    );
    return boxes.slice(1).map((box, i) => box.left - boxes[i].right);
  });

const setText = (part: Locator, text: string) =>
  part.evaluate((el, value) => {
    el.textContent = value;
  }, text);

// Just above the width where the numbers lose their columns, and a normal window.
for (const width of [901, 1280]) {
  test(`the added and deleted numbers line up from card to card, ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.locator(CARD).first()).toBeVisible();
    // The local review has no saved diff.
    await expect(page.locator('.home-card:has([data-open-review="seed-local"]) .home-card-size')).toHaveText("");
    await expectLinedUp(page, "seed sizes");

    // The seed changes are all one digit wide, so give one card longer numbers.
    // A saved diff is at most 8 MB, so seven digits is the longest count. The deleted
    // column fits five: a longer one moves the added number of its own card.
    const card = page.locator(CARD).filter({ has: page.locator(".stats") }).first();
    for (const [added, deleted] of [
      ["+7", "−12,345"],
      ["+100,000", "−7"],
      ["+123,456", "−12,345"],
      ["+7", "−100,000"],
      ["+123,456", "−123,456"],
      ["+1,234,567", "−1,234,567"],
    ]) {
      const size = `${added} ${deleted}`;
      await setText(card.locator(".add"), added);
      await setText(card.locator(".del"), deleted);
      const parts = deleted.length > "−12,345".length ? [".home-card-size .del", ".guide-book"] : undefined;
      await expectLinedUp(page, size, parts);
      expect(Math.min(...(await gaps(card))), `${size}: smallest gap`).toBeGreaterThanOrEqual(4);
    }

    // A zero is left out, and the number that stays keeps its column.
    await card.locator(".add").evaluate((el) => el.remove());
    await page.locator(`${CARD} .del`).last().evaluate((el) => el.remove());
    await expectLinedUp(page, "one number only");
  });
}

const LONG = "develop..add_customer_export_v2_tables_and_more_columns".repeat(3);

/** What sticks out: a card past its column, or a part or a line of text past its card. */
const stickingOut = (page: Page) =>
  page.locator("[data-home-cards]").evaluate((column) => {
    const right = (box: { right: number }) => Math.round(box.right);
    const out: string[] = [];
    for (const card of column.querySelectorAll(".home-card")) {
      if (!card.checkVisibility()) continue;
      const name = card.querySelector(".home-card-title")!.textContent!.slice(0, 30);
      const edge = right(card.getBoundingClientRect());
      if (edge !== right(column.getBoundingClientRect())) out.push(`card "${name}"`);
      const open = card.querySelector(".home-card-open")!;
      const texts = document.createTreeWalker(open, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        // The full age is for screen readers only and takes no room.
        if (node.parentElement!.closest(".sr-only")) continue;
        const text = document.createRange();
        text.selectNodeContents(node);
        if (right(text.getBoundingClientRect()) > right(open.getBoundingClientRect())) {
          out.push(`text of "${name}"`);
        }
      }
      for (const part of card.querySelectorAll(".home-card-aside, .home-card-aside > *")) {
        if (right(part.getBoundingClientRect()) > edge) out.push(`${part.className} of "${name}"`);
      }
    }
    return out;
  });

/** Home with the archive open, so every card is on screen. */
async function openHome(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/");
  await page.locator(".is-archived summary").click();
  await expect(page.locator(".is-archived .home-card").first()).toBeVisible();
}

// Both sides of the width where the layout changes, and a narrow and a normal window.
for (const width of [600, 900, 901, 1000, 1280]) {
  test(`a long text stays inside its card, ${width}px wide`, async ({ page }) => {
    await openHome(page, width);
    expect(await stickingOut(page), "seed texts").toEqual([]);

    for (const [name, part] of [
      ["range", page.locator(`${CARD} .home-card-range`).first()],
      ["repository", page.locator(`${CARD} .repo-badge`).first()],
      ["title", page.locator(`${CARD} .home-card-title`).first()],
      ["title in the archive", page.locator(".is-archived .home-card-title").first()],
      // The author has no element of its own.
      ["author", page.locator(`${CARD} .home-card-meta`).nth(1)],
    ] as const) {
      const before = (await part.textContent())!;
      await setText(part, LONG);
      expect.soft(await stickingOut(page), `long ${name}`).toEqual([]);
      if (width > 900) await expectLinedUp(page, `long ${name}`);
      await setText(part, before);
    }
  });
}

/**
 * What breaks the narrow card: a text that does not have the whole first row, or
 * numbers, a book or a link that are not on one row under it, from edge to edge.
 */
const brokenRows = (page: Page, oneRow: boolean) =>
  page.locator(CARD).evaluateAll((cards, oneRow) => {
    const out: string[] = [];
    for (const card of cards) {
      const name = card.querySelector(".home-card-title")!.textContent;
      const box = (selector: string) => card.querySelector(selector)!.getBoundingClientRect();
      const near = (a: number, b: number) => Math.abs(a - b) <= 1;
      const style = getComputedStyle(card);
      const { left, right } = card.getBoundingClientRect();
      const start = left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      const end = right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);

      const text = box(".home-card-open");
      if (!near(text.left, start) || !near(text.right, end)) {
        out.push(`"${name}" has ${Math.round(text.width)} of ${Math.round(end - start)}px`);
      }
      const row = [".home-card-size", ".guide-book", ".host-link, .host-link-space"].map(box);
      if (row.some((part) => part.top < text.bottom)) out.push(`a part beside "${name}"`);
      if (!near(row[0].left, start)) out.push(`numbers of "${name}" not at the left`);
      if (!near(row[2].right, end)) out.push(`link of "${name}" not at the right`);
      const middles = row.map((part) => (part.top + part.bottom) / 2);
      if (oneRow && !middles.every((middle) => near(middle, middles[0]))) {
        out.push(`more than one row under "${name}"`);
      }
    }
    return out;
  }, oneRow);

for (const width of [480, 600, 768, 900]) {
  test(`the card text has a row of its own above the numbers, ${width}px wide`, async ({ page }) => {
    await openHome(page, width);
    for (const [added, deleted] of [
      ["+1", "−1"],
      ["+1,234", "−567"],
      ["+1,234,567", "−1,234,567"],
    ]) {
      for (const [selector, value] of [[".add", added], [".del", deleted]]) {
        for (const part of await page.locator(`${CARD} ${selector}`).all()) await setText(part, value);
      }
      const size = `${added} ${deleted}`;
      // The longest counts, and any count at 480px, may push the book and the link down.
      const oneRow = width >= 600 && size.length < 20;
      expect.soft(await brokenRows(page, oneRow), size).toEqual([]);
      expect.soft(await stickingOut(page), size).toEqual([]);
    }
  });
}

for (const width of [600, 900]) {
  test(`a status label does not squeeze the card text, ${width}px wide`, async ({ page }) => {
    await openHome(page, width);
    // No seed card is opening or has failed, so add the label where the card puts it.
    const label = await page.locator(`${CARD} .home-card-aside`).first().evaluateHandle((aside) => {
      const label = document.createElement("span");
      aside.prepend(label);
      return label;
    });
    for (const [status, text] of [
      ["", "Updating"],
      ["is-failed", "Sign in first"],
      ["is-failed", `The host refused https://example.com/${"long-path/".repeat(12)} and closed the connection`],
    ]) {
      await label.evaluate((el, [status, text]) => {
        el.className = `home-card-status ${status}`;
        el.textContent = text;
      }, [status, text]);
      expect.soft(await brokenRows(page, true), text).toEqual([]);
      expect.soft(await stickingOut(page), text).toEqual([]);
    }
  });
}
