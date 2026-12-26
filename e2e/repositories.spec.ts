import { expect, test } from "@playwright/test";

test("the repositories panel opens at the right edge, takes focus and gives it back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  // The gh and az stubs exit with 1, and the seed has repositories of both.
  await expect(page.locator("[data-signed-out]")).toHaveCount(2);

  // The cards take the whole page, up to 960px.
  const card = (await page.locator(".home-card").first().boundingBox())!;
  expect(card.width).toBe(960);
  expect(card.x + card.width / 2).toBeCloseTo(640, 0);

  const button = page.locator("[data-open-repositories]");
  const panel = page.getByRole("dialog", { name: "Repositories" });
  const close = panel.getByRole("button", { name: "Close", exact: true });
  const openPanel = async () => {
    await button.click();
    await expect(panel).toBeVisible();
    await expect(close).toBeFocused();
  };
  const expectClosed = async () => {
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  };

  await openPanel();
  expect(await panel.boundingBox()).toEqual({ x: 820, y: 0, width: 460, height: 720 });
  // The close button sits on the title's line.
  const title = (await panel.locator("#repos-title").boundingBox())!;
  const cross = (await close.boundingBox())!;
  expect(cross.y + cross.height / 2).toBeCloseTo(title.y + title.height / 2, 0);
  expect(cross.x).toBeGreaterThan(title.x + title.width);

  // The add menu and the remove question work inside the dialog.
  await panel.locator('[data-open-repo-menu="github"]').click();
  await panel.getByRole("textbox", { name: "Search repositories" }).click();
  await expect(panel.locator(".repo-menu")).toBeVisible();
  await panel.locator(".repos-sheet header h2").click();
  await expect(panel.locator(".repo-menu")).toHaveCount(0);
  await panel.locator(".repo-row").first().hover();
  await panel.locator(".repo-remove").first().click();
  await expect(panel.locator(".repo-confirm")).toBeInViewport({ ratio: 1 });
  await panel.getByRole("button", { name: "Cancel" }).click();
  await expect(panel.locator(".repo-confirm")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expectClosed();

  await openPanel();
  await close.click();
  await expectClosed();

  await openPanel();
  // Under the last section is still the panel.
  await page.mouse.click(1000, 710);
  await expect(panel).toBeVisible();
  await page.mouse.click(200, 400);
  await expectClosed();
});

test("the remove question shows the whole name, on a wide and on a narrow screen", async ({
  page,
}) => {
  const repositories = [
    { provider: "github", owner: "example-org", name: "orchard" },
    { provider: "github", owner: "example-org", name: "orchard-harvest-planning-service" },
    // No place to break the line.
    { provider: "github", owner: "example-org", name: "orchard_harvest_planning_".repeat(4) },
    { provider: "azure-devops", owner: "fabrikam/Widgets", name: "Ledger export for the yearly audit" },
  ].map((row, index) => ({
    ...row,
    id: `long-${index}`,
    host: row.provider === "github" ? "github.com" : "dev.azure.com",
    webUrl: "https://example.com/",
    origin: false,
  }));
  await page.route("**/api/repositories", (route) => route.fulfill({ json: { repositories } }));

  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/");
    await page.locator("[data-open-repositories]").click();
    const panel = page.locator(".repos-panel");
    const box = (await panel.boundingBox())!;
    for (const { id, name } of repositories) {
      await panel.locator(`[data-configured-repository="${id}"]`).hover();
      await panel.locator(`[data-remove-repository="${id}"]`).click();
      const question = panel.locator(".repo-confirm");
      await expect(question).toContainText(`${name}?`);
      await question.scrollIntoViewIfNeeded();
      const parts = [question, ...(await question.getByRole("button").all())];
      expect(parts).toHaveLength(3);
      for (const part of parts) {
        const { x, width: wide } = (await part.boundingBox())!;
        expect(x, `${name} at ${width}`).toBeGreaterThanOrEqual(box.x);
        expect(x + wide, `${name} at ${width}`).toBeLessThanOrEqual(box.x + box.width);
        await expect(part).toBeInViewport({ ratio: 1 });
      }
      // Nothing sticks out of the box itself, and the buttons keep their words whole.
      expect(await question.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const cancel = question.getByRole("button", { name: "Cancel" });
      expect((await cancel.boundingBox())!.height).toBeLessThan(30);
      await cancel.click();
    }
  }
});

test("only a click outside the panel's box closes it", async ({ page }) => {
  const ledger = {
    provider: "azure-devops",
    host: "dev.azure.com",
    owner: "fabrikam/Widgets",
    webUrl: "https://example.com/",
  };
  const long = { ...ledger, id: "long", name: "ledger_export_for_audits_".repeat(4), origin: false };
  await page.route("**/api/repositories", (route) =>
    route.fulfill({ json: { repositories: [long] } }),
  );
  await page.route("**/api/repositories/search*", (route) =>
    route.fulfill({
      json: {
        repositories: Array.from({ length: 20 }, (_, index) => ({ ...ledger, name: `part-${index}` })),
      },
    }),
  );
  const panel = page.locator(".repos-panel");
  const openPanel = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.locator("[data-open-repositories]").click();
    await expect(panel).toBeVisible();
  };
  /** A point inside the panel, under its content and beside what hangs out of it. */
  const besideOverhang = async () => {
    const point = await panel.evaluate((dialog) => {
      dialog.scrollTo(0, dialog.scrollHeight);
      const box = dialog.getBoundingClientRect();
      const sheet = dialog.querySelector(".repos-sheet")!.getBoundingClientRect();
      const x = box.left + 16;
      const y = (sheet.bottom + box.bottom) / 2;
      return { x, y, onDialog: document.elementFromPoint(x, y) === dialog };
    });
    expect(point.onDialog).toBe(true);
    return point;
  };

  await openPanel(1280, 480);
  await panel.locator('[data-open-repo-menu="azure-devops"]').click();
  await expect(panel.locator(".repo-menu button")).toHaveCount(20);
  let point = await besideOverhang();
  await page.mouse.click(point.x, point.y);
  await expect(panel.locator(".repo-menu")).toHaveCount(0);
  await expect(panel).toBeVisible();

  // A drag over the edge keeps the panel, whichever side it starts on.
  await page.mouse.move(1000, 200);
  await page.mouse.down();
  await page.mouse.move(200, 200);
  await page.mouse.up();
  await expect(panel).toBeVisible();
  await page.mouse.down();
  await page.mouse.move(1000, 200);
  await page.mouse.up();
  await expect(panel).toBeVisible();

  await page.mouse.click(810, 200);
  await expect(panel).toBeHidden();

  // As wide as the window, the panel has no outside.
  await openPanel(320, 480);
  await panel.locator(".repo-row").hover();
  await panel.locator(".repo-remove").click();
  await expect(panel.locator(".repo-confirm")).toBeVisible();
  point = await besideOverhang();
  await page.mouse.click(point.x, point.y);
  await expect(panel.locator(".repo-confirm")).toHaveCount(0);
  await expect(panel).toBeVisible();
});

for (const width of [1440, 600]) {
  for (const provider of ["github", "azure-devops"] as const) {
    test(`a failed add shows its error with the ${provider} menu open, ${width}px wide`, async ({
      page,
    }) => {
      const hosts = {
        github: { host: "github.com", owner: "example-org" },
        "azure-devops": { host: "dev.azure.com", owner: "fabrikam/Widgets" },
      };
      const rows = (["github", "azure-devops"] as const).flatMap((name) =>
        Array.from({ length: 20 }, (_, index) => ({
          provider: name,
          ...hosts[name],
          name: `part-${index}`,
        })),
      );
      const message = "The repository could not be saved: the store is locked by another process.";
      let failed = 0;
      await page.route("**/api/repositories/search*", (route) =>
        route.fulfill({ json: { repositories: rows } }),
      );
      await page.route("**/api/repositories", (route) => {
        if (route.request().method() === "POST") {
          failed += 1;
          return route.fulfill({ status: 500, json: { error: message } });
        }
        // Enough rows in the list below the GitHub menu to scroll that menu's button away.
        const repositories = rows
          .filter((row) => row.provider === "azure-devops")
          .slice(10)
          .map((row) => ({ ...row, id: row.name, webUrl: "https://example.com/", origin: false }));
        return route.fulfill({ json: { repositories } });
      });
      await page.setViewportSize({ width, height: 720 });
      await page.goto("/");
      await page.locator("[data-open-repositories]").click();
      const panel = page.locator(".repos-panel");
      const toggle = panel.locator(`[data-open-repo-menu="${provider}"]`);
      const menu = panel.locator(".repo-menu");
      const error = panel.getByText(message);

      const expectErrorInView = async () => {
        await expect(error).toBeInViewport({ ratio: 1 });
        await expect(menu).toBeVisible();
        const covered = await error.evaluate((el) => {
          const { left, top, right, bottom } = el.getBoundingClientRect();
          return [
            [left + 2, top + 2],
            [right - 2, top + 2],
            [left + 2, bottom - 2],
            [right - 2, bottom - 2],
          ].filter(([x, y]) => !el.contains(document.elementFromPoint(x, y)));
        });
        expect(covered).toEqual([]);
      };

      await toggle.click();
      await expect(error).toHaveCount(0);
      await menu.locator('[data-add-repository$="/part-0"]').click();
      await expect.poll(() => failed).toBe(1);
      await expectErrorInView();

      // The wheel scrolls the panel once the menu is at its end, so the button can be out of view.
      await menu.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        const dialog = el.closest("dialog")!;
        dialog.scrollTop += el.getBoundingClientRect().top + 60;
      });
      if (provider === "github") await expect(toggle).not.toBeInViewport();
      await menu.getByRole("button").last().click();
      await expect.poll(() => failed).toBe(2);
      await expectErrorInView();

      // A menu that is opened again starts without the old error.
      await toggle.click();
      await toggle.click();
      await expect(error).toHaveCount(0);
    });
  }
}
