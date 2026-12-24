import { afterEach, expect, test, vi } from "vitest";
import { mount, tick, unmount } from "svelte";
import { pullRequestSyncKey } from "$lib/shared/contracts/provenance";
import type { ReviewPageData } from "$lib/shared/page-data";
import { resetReviewSession } from "$lib/client/state/review.svelte";
import AppShell from "../AppShell.svelte";
import { GUIDE_CHAPTERED } from "./fixture";

let mounted: ReturnType<typeof mount> | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  vi.unstubAllGlobals();
  if (mounted) unmount(mounted);
  mounted = null;
  host?.remove();
  host = null;
  resetReviewSession();
  localStorage.clear();
});

const HEAD = "b".repeat(40);
const BASE = "a".repeat(40);

const source = {
  kind: "pull-request" as const,
  provider: "github" as const,
  host: "github.com",
  repository: { id: "1", owner: "octo", name: "hello", webUrl: "https://github.com/octo/hello" },
  number: 7,
  webUrl: "https://github.com/octo/hello/pull/7",
  sourceRef: "refs/heads/feature/pin",
  targetRef: "refs/heads/main",
  sourceCommit: HEAD,
  targetCommit: BASE,
  providerContext: { kind: "github" as const },
};

const changed = (path: string, additions: number, deletions: number) => ({
  path,
  additions,
  deletions,
  stub: true,
});

function hostedPage(over: Partial<ReviewPageData> = {}): ReviewPageData {
  return {
    kind: "review",
    status: "ok",
    reviewId: "rev-1",
    title: GUIDE_CHAPTERED.title,
    guide: { ...GUIDE_CHAPTERED, source },
    outcomes: [],
    catalog: [
      {
        provider: "github",
        host: "github.com",
        repository: source.repository,
        syncedAt: "2026-12-01T00:00:00.000Z",
        pullRequests: [
          {
            provider: "github",
            host: "github.com",
            repository: source.repository,
            number: 7,
            webUrl: source.webUrl,
            title: GUIDE_CHAPTERED.title,
            sourceRef: source.sourceRef,
            targetRef: source.targetRef,
            sourceCommit: HEAD,
            targetCommit: BASE,
            isDraft: false,
            status: "active",
            author: "sam-rivers",
            isReviewer: true,
            isAuthor: false,
          },
        ],
      },
    ],
    actions: [],
    agentConnected: false,
    diff: {
      sourceCommit: HEAD,
      targetCommit: BASE,
      files: [changed("a.ts", 1000, 2), changed("b.ts", 3, 0), changed("c.ts", 0, 1)],
      intent: {
        description: "Pins `maps` to the model.\r\n\r\n<img src=x onerror=alert(1)>\r\nSecond line.",
        commits: [
          { sha: "1", subject: "one", body: "" },
          { sha: "2", subject: "two", body: "" },
        ],
      },
    },
    ...over,
  };
}

async function openingOf(data: ReviewPageData): Promise<HTMLElement> {
  host = document.createElement("div");
  document.body.appendChild(host);
  mounted = mount(AppShell, { target: host, props: { data } });
  await tick();
  return host.querySelector(".guide-opening") as HTMLElement;
}

function facts(opening: HTMLElement): Record<string, string> {
  return Object.fromEntries(
    [...opening.querySelectorAll("dt")].map((dt) => [
      dt.textContent!.trim(),
      dt.nextElementSibling!.textContent!.replace(/\s+/g, " ").trim(),
    ]),
  );
}

test("a review opens on Guide, the first tab, with the opening section above the chapters", async () => {
  const opening = await openingOf(hostedPage());
  expect([...host!.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent?.trim())).toEqual([
    "Guide",
    "Diff",
  ]);
  expect(host!.querySelector("#app")?.getAttribute("data-tab")).toBe("guide");
  expect(host!.querySelector(".guide-doc")?.firstElementChild).toBe(opening);
  expect(opening.querySelector("h2")?.textContent).toBe("Maps pin");
  expect(facts(opening)).toEqual({
    Author: "sam-rivers",
    Branch: "feature/pin into main",
    Size: "3 files, +1003 −3",
    Commits: "2",
    Guide: "",
  });
  expect(opening.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Guide up to date");
});

test("the description keeps paragraphs and inline code and shows HTML as text", async () => {
  const opening = await openingOf(hostedPage());
  const desc = opening.querySelector(".desc")!;
  expect(desc.querySelectorAll("p")).toHaveLength(2);
  expect(desc.querySelector("code")?.textContent).toBe("maps");
  expect(desc.querySelector("img")).toBeNull();
  expect(desc.textContent).toContain("<img src=x onerror=alert(1)>");
});

test("a cut commit list shows a plus", async () => {
  const page = hostedPage();
  page.diff!.intent!.truncated = true;
  expect(facts(await openingOf(page)).Commits).toBe("2+");
});

test.each([
  ["the catalog has a newer commit", { outdatedWarning: "outdated" }],
  [
    "the saved diff is newer than the guide",
    { diff: { sourceCommit: "c".repeat(40), targetCommit: BASE, files: [] } },
  ],
])("the guide is out of date when %s", async (_, over) => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const page = hostedPage(over);
  const opening = await openingOf(page);
  const book = opening.querySelector<HTMLButtonElement>('button[data-guide-book="yellow"]')!;
  expect(book.getAttribute("aria-label")).toBe("Guide out of date. Copy the update prompt");
  book.click();
  await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(`/guided-pr-review ${page.guide.source!.webUrl}`));
});

test("a local review leaves out what it does not have, labels included", async () => {
  const opening = await openingOf(
    hostedPage({
      guide: { ...GUIDE_CHAPTERED, range: "main...feature/pin" },
      catalog: [],
      diff: undefined,
    }),
  );
  // Without a saved diff, size comes from the guide: two chapter files and one omitted file.
  expect(facts(opening)).toEqual({
    Branch: "main...feature/pin",
    Size: expect.stringMatching(/^3 files, \+\d+/),
    Guide: "",
  });
  expect(opening.querySelector(".desc")).toBeNull();
});
