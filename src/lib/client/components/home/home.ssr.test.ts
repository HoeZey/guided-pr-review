import { afterEach, expect, test } from "vitest";
import { render } from "svelte/server";
import {
  HOME_FIXTURE,
  HOME_FIXTURE_DISCONNECTED,
  HOME_FIXTURE_WAITING,
} from "$lib/shared/home-fakes";
import { reviewPath } from "$lib/shared/domain/overview";
import { resetHomeUi } from "$lib/client/state/home.svelte";
import AppShell from "../AppShell.svelte";

afterEach(() => {
  resetHomeUi();
});

test("SSR Home HTML contains projected groups, badges, ranges, and states before JS", () => {
  const { body } = render(AppShell, { props: { data: HOME_FIXTURE } });
  expect(body).toContain("To review");
  expect(body).toContain("Your pull requests");
  expect(body).not.toContain("Authored by me");
  expect(body).toContain('<details class="home-group" open');
  expect(body).toContain("Local changes");
  expect(body).toContain("Merged and closed");
  expect(body).toContain("Current work");
  expect(body).toContain("Outdated work");
  expect(body).toContain("Archived work");
  expect(body).toContain("Local range");
  expect(body).not.toContain("Open from host");
  expect(body).not.toContain("data-queue-open");
  expect(body).toContain("braidteam/BRAID / braid-connection-designer");
  expect(body).not.toContain("feature/review-me");
  expect(body).toContain("main ← feature/one");
  expect(body).toContain("Open in Azure DevOps");
  expect(body).toMatch(/\d+ weeks? ago/);
  expect(body).toContain("Last synced 2026-09-14 12:00 UTC");
  const cards = body.slice(body.indexOf('data-home-cards'), body.indexOf("data-home-controls"));
  // The column is in a closed dialog.
  const dialog = body.slice(body.indexOf("<dialog"), body.indexOf("</dialog>"));
  expect(dialog).toContain("data-home-controls");
  expect(dialog).not.toMatch(/^<dialog[^>]* open/);
  const headerButton = (html: string) =>
    html.slice(html.indexOf("data-open-repositories"), html.indexOf("data-home-cards"));
  // The failed snapshot belongs to no configured repository here.
  expect(headerButton(body)).toContain('aria-label="Repositories"');
  expect(headerButton(body)).not.toContain("refresh-dot");
  const ado = body.slice(body.indexOf('data-host="azure-devops"'));
  expect(cards).not.toContain("Azure DevOps returned 401");
  // The failed repository is not in the list, so its error says nothing useful here.
  expect(ado).not.toContain("Azure DevOps returned 401");
  const withRow = render(AppShell, {
    props: {
      data: {
        ...HOME_FIXTURE,
        repositories: [
          {
            provider: "azure-devops",
            host: "dev.azure.com",
            id: "repo-2",
            owner: "braidteam/BRAID",
            name: "other-repo",
            webUrl: "https://dev.azure.com/braidteam/BRAID/_git/other-repo",
            origin: false,
          },
        ],
      },
    },
  }).body;
  expect(headerButton(withRow)).toContain('aria-label="Repositories, a repository failed to sync"');
  expect(headerButton(withRow)).toContain('class="refresh-dot"');
  const adoWithRow = withRow.slice(withRow.indexOf('data-host="azure-devops"'));
  const heading = adoWithRow.slice(0, adoWithRow.indexOf('data-configured-repository="repo-2"'));
  const row = adoWithRow.slice(adoWithRow.indexOf('data-configured-repository="repo-2"'));
  expect(heading).not.toContain("Azure DevOps returned 401");
  expect(row).not.toContain('aria-label="Refresh failed"');
  expect(row).toContain('data-catalog-error="repo-2">Azure DevOps returned 401');
  expect(body).toContain('data-guide-book="green"');
  expect(body).toContain('data-guide-book="yellow"');
  expect(body).toContain('data-guide-book="grey"');
  expect(body).toContain('data-archive-status="Merged"');
  expect(body).toContain('data-archive-status="Closed"');
  expect(body).not.toContain(">No guide<");
  expect(body).not.toContain("Update Diff");
  expect(body).not.toContain("Open saved");
  expect(body).not.toContain("Generate guide");
  expect(body).toContain("Refresh");
  expect(body).toContain('data-open-repo-menu="github"');
  expect(body).toContain('data-open-repo-menu="azure-devops"');
  expect(body).toContain('data-ado-organization');
  expect(body).not.toContain("Search repositories");
  expect(body).not.toContain("Repository URL");
  expect(body).not.toContain("Add repository");
  expect(body).toContain('href="' + reviewPath("saved-current") + '"');
  expect(body).toContain('href="' + reviewPath("saved-outdated") + '"');
  expect(body).toContain('href="' + reviewPath("saved-local") + '"');
  expect(body).toContain("home-group is-archived");
  expect(body).not.toContain("Loading…");
  expect(body).not.toContain("Closed unguided");
});

test("SSR Home does not card an unsaved catalog pull request", () => {
  const waiting = render(AppShell, { props: { data: HOME_FIXTURE_WAITING } }).body;
  expect(waiting).not.toContain("Waiting");
  expect(waiting).not.toContain("data-queue-open");
  expect(waiting).not.toContain("Open from host");

  const disconnected = render(AppShell, { props: { data: HOME_FIXTURE_DISCONNECTED } }).body;
  expect(disconnected).not.toContain("Open from host");
  expect(disconnected).not.toContain("data-queue-open");
  expect(disconnected).not.toContain("skill must be running to open a pull request");
  expect(disconnected).toContain("Refresh");
});

test("a card shows the lines of its saved diff, short from five digits, and no zero", () => {
  const sized = (id: string, size: { additions?: number; deletions?: number }) => ({
    ...HOME_FIXTURE.reviews.find((review) => review.id === "saved-local")!,
    id,
    ...size,
  });
  const { body } = render(AppShell, {
    props: {
      data: {
        ...HOME_FIXTURE,
        catalog: [],
        reviews: [
          sized("four-digits", { additions: 9999, deletions: 7 }),
          sized("thousands", { additions: 10000, deletions: 123456 }),
          sized("millions", { additions: 999999, deletions: 1234567 }),
          sized("adds-only", { additions: 4, deletions: 0 }),
          sized("no-diff", {}),
        ],
      },
    },
  });
  const sizes = [...body.matchAll(/<span class="home-card-size">(.*?)<\/span>(?:\s|<!--[^>]*-->)*<span(?= class="guide-book)/gs)].map(
    (match) => match[1].replace(/<[^>]*>/g, "").trim(),
  );
  expect(sizes).toEqual(["+9,999 −7", "+10k −123k", "+1m −1.2m", "+4", ""]);
  expect(body).toContain('<span class="add">+9,999</span>');
  expect(body).toContain('<span class="del">−7</span>');
});

test("a catalog card shows the size of its saved review", () => {
  const data = {
    ...HOME_FIXTURE,
    reviews: HOME_FIXTURE.reviews.map((review) =>
      review.id === "saved-current" ? { ...review, additions: 31, deletions: 9 } : review,
    ),
  };
  const { body } = render(AppShell, { props: { data } });
  expect(body).toContain('<span class="add">+31</span>');
  expect(body).toContain('<span class="del">−9</span>');
});
