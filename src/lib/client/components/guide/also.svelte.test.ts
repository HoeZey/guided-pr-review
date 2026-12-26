// The app shell with page data: a file says which other chapters hold it, and links there.
import { afterEach, expect, test, vi } from "vitest";
import { mount, tick, unmount } from "svelte";
import { GuideV1 } from "$lib/shared/contracts/guide";
import type { ReviewPageData } from "$lib/shared/page-data";
import { resetPreferences } from "$lib/client/state/preferences.svelte";
import { resetReviewSession, session } from "$lib/client/state/review.svelte";
import AppShell from "../AppShell.svelte";

let mounted: ReturnType<typeof mount> | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  if (mounted) unmount(mounted);
  mounted = null;
  host?.remove();
  host = null;
  resetReviewSession();
  resetPreferences();
  localStorage.clear();
  vi.restoreAllMocks();
});

/** One added line at this place, so two chapters hold different parts of a file. */
const file = (path: string, line = 1) => ({
  path,
  hunks: [
    {
      header: `@@ -${line},0 +${line},1 @@`,
      newStart: line,
      lines: [{ type: "added", content: "x", newLine: line }],
    },
  ],
});

function guide(extra: Record<string, unknown> = {}) {
  const chapter = (id: string, title: string, paths: string[]) => ({
    id,
    title,
    why: "Why.",
    files: paths.map((path) => file(path, id.length * 10 + id.charCodeAt(0))),
  });
  return GuideV1.parse({
    version: 1,
    title: "Shared file",
    base: "a".repeat(40),
    head: "b".repeat(40),
    chapters: [
      chapter("one", "First part", ["src/shared.ts", "src/alone.ts"]),
      chapter("two", "Second part", ["src/middle.ts"]),
      chapter("three", "Third part", ["src/shared.ts"]),
    ],
    omitted: [{ path: "docs/diagram.png", reason: "binary" }],
    ...extra,
  });
}

async function render(data = guide()) {
  const page: ReviewPageData = {
    kind: "review",
    status: "ok",
    reviewId: "shared-file",
    title: data.title,
    guide: data,
    outcomes: [],
    catalog: [],
    actions: [],
    agentConnected: false,
  };
  host = document.createElement("div");
  document.body.appendChild(host);
  mounted = mount(AppShell, { target: host, props: { data: page } });
  await tick();
  return host;
}

/** What the header of each file says about chapters, by file id. */
function said(root: HTMLElement, selector: string) {
  return Object.fromEntries(
    [...root.querySelectorAll<HTMLElement>(selector)].map((el) => [
      el.id,
      el.querySelector(".file-head .also")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    ]),
  );
}

const links = (root: HTMLElement, id: string) => [
  ...root.querySelectorAll<HTMLAnchorElement>(`#${id} .file-head .also a`),
];

test("a Guide file names its other chapters, and the link scrolls there without toggling", async () => {
  const root = await render();
  expect(said(root, ".file.stage")).toEqual({
    "file-one-0": "Also in chapter 3",
    "file-one-1": "",
    "file-two-0": "",
    "file-three-0": "Also in chapter 1",
  });

  const [link] = links(root, "file-one-0");
  expect(link.title).toBe("Third part");
  expect(link.getAttribute("href")).toBe("#file-three-0");
  const scroll = vi.fn();
  root.querySelector<HTMLElement>("#file-three-0")!.scrollIntoView = scroll;
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  link.dispatchEvent(event);
  await tick();

  expect(event.defaultPrevented).toBe(true);
  expect(scroll).toHaveBeenCalled();
  expect(session.selectedChapterId).toBe("three");
  expect(session.selectedGuidePath).toBe("src/shared.ts");
  expect(session.collapsed.size).toBe(0);
});

test("a Diff file names every chapter that explains it, and the link opens Guide there", async () => {
  const root = await render();
  (root.querySelector('[data-tab="diff"]') as HTMLButtonElement).click();
  await tick();
  const diffId = (path: string) => root.querySelector(`section.file:not(.stage)[data-path="${path}"]`)!.id;
  expect(said(root, "section.file:not(.stage)")).toEqual({
    [diffId("docs/diagram.png")]: "",
    [diffId("src/alone.ts")]: "Explained in chapter 1",
    [diffId("src/middle.ts")]: "Explained in chapter 2",
    [diffId("src/shared.ts")]: "Explained in chapters 1 and 3",
  });

  const [, third] = links(root, diffId("src/shared.ts"));
  expect(third.title).toBe("Third part");
  const target = root.querySelector<HTMLElement>("#file-three-0")!;
  // A hidden element cannot be scrolled to, so Guide has to be showing by then.
  const hiddenAtScroll: boolean[] = [];
  target.scrollIntoView = () => hiddenAtScroll.push(target.closest("main")!.hidden);
  third.click();
  await vi.waitFor(() => expect(hiddenAtScroll).toEqual([false]));
  expect(root.querySelector("#app")?.getAttribute("data-tab")).toBe("guide");
  expect(session.selectedChapterId).toBe("three");
  expect(session.selectedGuidePath).toBe("src/shared.ts");
});

test("a list of three chapters reads as a sentence", async () => {
  const data = guide();
  data.chapters[1].files.push(file("src/shared.ts", 900));
  const root = await render(data);
  expect(said(root, ".file.stage")["file-two-1"]).toBe("Also in chapters 1 and 3");
  expect(said(root, "section.file:not(.stage)")["diff-file-3"]).toBe("Explained in chapters 1, 2 and 3");
});

test("a review without a guide says nothing in Diff", async () => {
  const root = await render(guide({ unchaptered: true }));
  expect(root.querySelectorAll(".file-head").length).toBeGreaterThan(0);
  expect(root.querySelector(".file-head .also")).toBeNull();
});

/** The rows about hidden lines in each file, by file id. */
const hidden = (root: HTMLElement, selector: string) =>
  Object.fromEntries(
    [...root.querySelectorAll<HTMLElement>(selector)].map((el) => [
      el.id,
      [...el.querySelectorAll(".hunk-header")].map((row) => row.textContent?.replace(/\s+/g, " ").trim()),
    ]),
  );

test("the rows between parts count the hidden lines and, in Guide, link to their chapter", async () => {
  const data = guide();
  const parts = (...lines: number[]) => ({
    path: "src/shared.ts",
    hunks: lines.map((line) => file("src/shared.ts", line).hunks[0]),
  });
  data.chapters[0].files[0] = parts(8, 20);
  data.chapters[2].files[0] = parts(10, 90);
  const root = await render(data);
  expect(hidden(root, ".file.stage")).toMatchObject({
    "file-one-0": [
      "7 lines hidden",
      "11 lines hidden, with changes from chapter 3",
      "Later lines hidden, with changes from chapter 3",
    ],
    "file-three-0": [
      "9 lines hidden, with changes from chapter 1",
      "79 lines hidden, with changes from chapter 1",
    ],
  });
  expect(hidden(root, 'section.file:not(.stage)[data-path="src/shared.ts"]')).toEqual({
    "diff-file-3": ["7 lines hidden", "1 line hidden", "9 lines hidden", "69 lines hidden"],
  });
  expect(root.textContent).not.toContain("@@");

  const link = root.querySelector<HTMLAnchorElement>("#file-one-0 .hunk-header a")!;
  expect(link.textContent).toBe("3");
  expect(link.title).toBe("Third part");
  expect(link.getAttribute("href")).toBe("#file-three-0");
  const scroll = vi.fn();
  root.querySelector<HTMLElement>("#file-three-0")!.scrollIntoView = scroll;
  link.click();
  await tick();
  expect(scroll).toHaveBeenCalled();
  expect(session.selectedChapterId).toBe("three");
});

test("a row with hidden changes from two chapters names both", async () => {
  const data = guide();
  data.chapters[0].files[0] = file("src/shared.ts", 40);
  data.chapters[1].files.push(file("src/shared.ts", 5));
  data.chapters[2].files[0] = file("src/shared.ts", 6);
  const root = await render(data);
  expect(hidden(root, ".file.stage")["file-one-0"]).toEqual(["39 lines hidden, with changes from chapters 2 and 3"]);
});
