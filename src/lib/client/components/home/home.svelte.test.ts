import { afterEach, expect, test, vi } from "vitest";
import { mount, tick, unmount } from "svelte";
import {
  HOME_FIXTURE,
  HOME_FIXTURE_DISCONNECTED,
  HOME_FIXTURE_WAITING,
  SHA_C,
} from "$lib/shared/home-fakes";
import { reviewPath } from "$lib/shared/domain/overview";
import { CATALOG_REFRESH_STALE_MS } from "$lib/shared/domain/catalog";
import type { CatalogPullRequest, CatalogSnapshot } from "$lib/shared/contracts/catalog";
import type { HomePageData } from "$lib/shared/page-data";
import { resetHomeUi, homeUi, addRepository } from "$lib/client/state/home.svelte";
import { HOME_GROUPS_KEY } from "$lib/client/browser/preferences";
import { resetReviewSession } from "$lib/client/state/review.svelte";
import AppShell from "../AppShell.svelte";

let mounted: ReturnType<typeof mount> | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  if (mounted) unmount(mounted);
  mounted = null;
  host?.remove();
  host = null;
  resetReviewSession();
  resetHomeUi();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

function renderHome() {
  host = document.createElement("div");
  document.body.appendChild(host);
  mounted = mount(AppShell, { target: host, props: { data: HOME_FIXTURE } });
  return host;
}

function homeFetch(handler?: (url: string, init?: RequestInit) => Promise<unknown> | unknown) {
  return vi.fn((url: string, init?: RequestInit) => {
    const handled = handler?.(url, init);
    if (handled !== undefined) return Promise.resolve(handled);
    if (url === "/api/connections") {
      return Promise.resolve({
        ok: true,
        statusText: "OK",
        json: async () => ({ connections: [] }),
      });
    }
    if (url === "/api/repositories") {
      return Promise.resolve({
        ok: true,
        statusText: "OK",
        json: async () => ({ repositories: [] }),
      });
    }
    if (String(url).startsWith("/api/repositories/search") || String(url).startsWith("/api/repositories/search?")) {
      return Promise.resolve({
        ok: true,
        statusText: "OK",
        json: async () => ({ repositories: [] }),
      });
    }
    if (url === "/api/catalog") {
      return Promise.resolve({
        ok: true,
        statusText: "OK",
        json: async () => ({ skipped: false }),
      });
    }
    if (url === "/api/reviews") {
      return Promise.resolve({
        ok: true,
        statusText: "OK",
        json: async () => ({
          reviews: HOME_FIXTURE.reviews,
          catalog: HOME_FIXTURE.catalog,
          actions: HOME_FIXTURE.actions,
          agentConnected: HOME_FIXTURE.agentConnected,
          activeId: HOME_FIXTURE.activeId,
          repositories: HOME_FIXTURE.repositories,
        }),
      });
    }
    return Promise.resolve({
      ok: true,
      statusText: "OK",
      json: async () => ({}),
    });
  });
}

function homeFetchUrls(fetchSpy: ReturnType<typeof vi.fn>): string[] {
  return fetchSpy.mock.calls.map(([url]) => String(url));
}

function homeSection(root: ParentNode, title: string): HTMLDetailsElement {
  const section = [...root.querySelectorAll("details.home-group")].find(
    (el) => el.querySelector("h2")?.textContent === title,
  );
  if (!(section instanceof HTMLDetailsElement)) throw new Error(`missing ${title}`);
  return section;
}

test("the grey and yellow books copy the guide prompt, the green one is not a button", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const fetchSpy = homeFetch();
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await tick();
  const path = location.pathname;
  for (const status of ["grey", "yellow"]) {
    const book = root.querySelector<HTMLButtonElement>(`button[data-guide-book="${status}"]`)!;
    const card = book.closest(".home-card")!;
    const url = card.querySelector("a.host-link")!.getAttribute("href");
    expect(!!book.querySelector("svg .dot")).toBe(status === "yellow");
    book.click();
    await vi.waitFor(() => {
      expect(card.querySelector('[role="status"]')!.textContent).toBe("Copied");
    });
    expect(writeText).toHaveBeenLastCalledWith(`/guided-pr-review ${url}`);
    expect(card.querySelector("[data-prompt-text]")).toBeNull();
  }
  expect(location.pathname).toBe(path);
  const green = root.querySelector('[data-guide-book="green"]')!;
  expect(green.closest("button")).toBeNull();
  expect(green.querySelector("svg .dot")).toBeNull();
});

test("a refused clipboard shows the prompt as text until Escape or an outside press", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("blocked")) } });
  vi.stubGlobal("fetch", homeFetch());
  const root = renderHome();
  await tick();
  const book = root.querySelector<HTMLButtonElement>('button[data-guide-book="yellow"]')!;
  const card = book.closest(".home-card")!;
  const url = card.querySelector("a.host-link")!.getAttribute("href");
  const shown = () => card.querySelector("[data-prompt-text]");
  const press = (target: Element) =>
    target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  for (const dismiss of [
    () => book.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    () => press(document.body),
  ]) {
    book.click();
    await vi.waitFor(() => {
      expect(shown()?.textContent).toBe(`/guided-pr-review ${url}`);
    });
    expect(card.querySelector('[role="status"]')!.textContent).toBe("Could not copy");
    press(shown()!);
    await tick();
    expect(shown()).toBeTruthy();
    dismiss();
    await tick();
    expect(shown()).toBeNull();
  }
});

test("Home restores a collapsed section and keeps the next choice", async () => {
  localStorage.setItem(
    HOME_GROUPS_KEY,
    JSON.stringify({ archived: true, "my-published-prs": false }),
  );
  vi.stubGlobal("fetch", homeFetch());
  const root = renderHome();
  await tick();
  expect(homeSection(root, "Merged and closed").open).toBe(true);
  expect(homeSection(root, "Your pull requests").open).toBe(false);

  const published = homeSection(root, "Your pull requests");
  published.open = true;
  published.dispatchEvent(new Event("toggle"));
  await tick();
  expect(homeSection(root, "Your pull requests").open).toBe(true);
  expect(JSON.parse(localStorage.getItem(HOME_GROUPS_KEY) ?? "{}")).toMatchObject({
    archived: true,
    "my-published-prs": true,
  });

  unmount(mounted!);
  mounted = null;
  root.remove();
  const again = renderHome();
  await tick();
  expect(homeSection(again, "Your pull requests").open).toBe(true);
  expect(homeSection(again, "Merged and closed").open).toBe(true);
});

test("hydration renders projected Home from page data without refetching list or catalog", async () => {
  const fetchSpy = homeFetch();
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await tick();
  expect(root.querySelector(".home-group h2")?.textContent).toBe("To review");
  expect(root.querySelector(`[data-open-review="saved-current"]`)?.getAttribute("href")).toBe(
    reviewPath("saved-current"),
  );
  expect(root.querySelector(`[data-open-review="saved-outdated"]`)?.getAttribute("href")).toBe(
    reviewPath("saved-outdated"),
  );
  expect(root.querySelector(`[data-open-review="saved-local"]`)?.getAttribute("href")).toBe(
    reviewPath("saved-local"),
  );
  expect(root.querySelector("[data-queue-open]")).toBeNull();
  expect(root.textContent).not.toContain("Open from host");
  expect(root.querySelector("[data-queue-update-diff]")).toBeNull();
  expect(root.querySelector("[data-queue-generate]")).toBeNull();
  expect(root.querySelector(".home-card-status.is-outdated")).toBeNull();
  expect(
    [...root.querySelectorAll(".home-card-status")].map((el) => el.textContent),
  ).not.toContain("No guide");
  expect(root.textContent).not.toContain("Update Diff");
  expect(root.textContent).not.toContain("Generate guide");
  expect(root.textContent).not.toContain("Open saved");
  expect(root.querySelector('[data-guide-book="green"]')?.getAttribute("aria-label")).toBe(
    "Guide up to date",
  );
  expect(root.querySelector('[data-guide-book="yellow"]')?.getAttribute("aria-label")).toBe(
    "Guide out of date. Copy the update prompt",
  );
  expect(root.querySelector('[data-guide-book="grey"]')?.getAttribute("aria-label")).toBe(
    "No guide yet. Copy the prompt",
  );
  expect(root.querySelector('[data-guide-book="grey"] svg path')?.getAttribute("d")).toContain(
    "M4 19.5",
  );
  expect(root.querySelector('[data-guide-book="green"] svg path')?.getAttribute("d")).toContain(
    "M12 5v16",
  );
  expect(root.querySelector('[data-guide-book="yellow"] svg path')?.getAttribute("d")).toContain(
    "M12 5v16",
  );
  expect(
    [...root.querySelectorAll("[data-archive-status]")].map((el) => el.textContent),
  ).toEqual(["Merged", "Closed", "Closed"]);
  expect(
    [...root.querySelectorAll(".home-group.is-archived [data-guide-book]")].map((el) =>
      el.getAttribute("data-guide-book"),
    ),
  ).toEqual(["green", "green", "green"]);
  const refresh = root.querySelector("[data-queue-refresh]");
  expect(refresh?.querySelector("svg.refresh-icon path")?.getAttribute("d")).toContain("M3 12a9");
  expect(refresh?.textContent?.trim()).not.toBe("Refresh");
  expect(root.querySelector("[data-open-paste]")).toBeNull();
  expect(root.querySelector("#paste-modal")).toBeNull();
  expect(root.querySelector("[data-home-controls] [data-repository-search]")).toBeNull();
  expect(root.querySelector('[data-open-repo-menu="github"]')).toBeTruthy();
  expect(root.querySelector('[data-open-repo-menu="azure-devops"]')).toBeTruthy();
  // Without an Azure DevOps repository there is no organization to start from.
  expect((root.querySelector("[data-ado-organization]") as HTMLInputElement).value).toBe("");
  expect((root.querySelector("[data-ado-project]") as HTMLInputElement).value).toBe("");
  expect(root.querySelector("[data-add-repository-input]")).toBeNull();
  expect(root.textContent).not.toContain("Repository URL");
  expect(root.querySelector("[data-home-cards] .home-group")).toBeTruthy();
  expect(root.querySelector(".home-group.is-archived summary h2")?.textContent).toBe("Merged and closed");
  expect(
    homeFetchUrls(fetchSpy).every(
      (url) =>
        url === "/api/connections" ||
        url === "/api/repositories" ||
        String(url).startsWith("/api/repositories/search") ||
        url === "/api/catalog" ||
        url === "/api/reviews",
    ),
  ).toBe(true);
  unmount(mounted!);
  mounted = null;
  root.remove();
  host = document.createElement("div");
  document.body.appendChild(host);
  mounted = mount(AppShell, { target: host, props: { data: HOME_FIXTURE_WAITING } });
  await tick();
  expect(host.querySelector("[data-queue-generate]")).toBeNull();
  expect(host.textContent).not.toContain("Waiting");
  expect(homeFetchUrls(fetchSpy).some((url) => url.includes("actions"))).toBe(false);
});

test("background catalog check dots the refresh icon without adding a card", async () => {
  let catalogBody: { reviews: typeof HOME_FIXTURE.reviews; catalog: typeof HOME_FIXTURE.catalog } | null =
    null;
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/catalog") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ skipped: false }),
      };
    }
    if (url === "/api/reviews") {
      const nextCatalog = structuredClone(HOME_FIXTURE.catalog);
      nextCatalog[0].pullRequests.push({
        ...HOME_FIXTURE.catalog[0].pullRequests[0],
        number: 9999,
        title: "Brand new review request",
        webUrl:
          "https://dev.azure.com/braidteam/BRAID/_git/braid-connection-designer/pullrequest/9999",
        sourceCommit: SHA_C,
        isReviewer: true,
        isAuthor: false,
        status: "active",
      });
      catalogBody = {
        reviews: HOME_FIXTURE.reviews,
        catalog: nextCatalog,
      };
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          reviews: catalogBody!.reviews,
          catalog: catalogBody!.catalog,
          actions: [],
          agentConnected: true,
          activeId: HOME_FIXTURE.activeId,
          repositories: [],
        }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(homeFetchUrls(fetchSpy).filter((url) => url === "/api/catalog")).toHaveLength(1);
  });
  await vi.waitFor(() => {
    expect(root.querySelector("[data-refresh-dot]")).toBeTruthy();
  });
  expect(root.querySelector("[data-queue-refresh]")?.getAttribute("title")).toBe("New changes to pull");
  expect(root.textContent).not.toContain("Brand new review request");
  expect(root.querySelector(".home-card-title")?.textContent).toBe("Current work");
  expect(homeUi.refreshing).toBe(false);
  expect(homeUi.hasNewChanges).toBe(true);
  expect(JSON.parse(String((fetchSpy.mock.calls.find(([url]) => url === "/api/catalog")?.[1] as RequestInit).body))).toEqual(
    { reason: "focus" },
  );
});

test("host actions keep stale Home visible while the API request is in flight", async () => {
  let catalogCalls = 0;
  let resolvePost: ((value: unknown) => void) | undefined;
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/catalog") {
      catalogCalls += 1;
      if (catalogCalls === 1) {
        return {
          ok: true,
          statusText: "OK",
          json: async () => ({ skipped: false }),
        };
      }
      return new Promise((resolve) => {
        resolvePost = resolve;
      });
    }
    if (url === "/api/reviews") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          reviews: HOME_FIXTURE.reviews,
          catalog: HOME_FIXTURE.catalog,
          actions: HOME_FIXTURE.actions,
          agentConnected: true,
          activeId: HOME_FIXTURE.activeId,
          repositories: [],
        }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(catalogCalls).toBe(1);
    expect(homeUi.refreshing).toBe(false);
  });
  homeUi.lastCatalogRefreshAt = null;
  (root.querySelector("[data-queue-refresh]") as HTMLButtonElement).click();
  await tick();
  expect(root.querySelector(".home-group h2")?.textContent).toBe("To review");
  expect(root.querySelector(".home-card-title")?.textContent).toBe("Current work");
  expect(root.querySelector("[data-queue-refresh]")?.classList.contains("is-spinning")).toBe(true);
  expect(root.querySelector("[data-queue-refresh]")?.getAttribute("aria-busy")).toBe("true");
  expect(homeFetchUrls(fetchSpy).filter((url) => url === "/api/catalog").length).toBeGreaterThan(1);
  expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/actions")).toBe(false);
  resolvePost?.({
    ok: true,
    statusText: "OK",
    json: async () => ({ skipped: false }),
  });
  await vi.waitFor(() => {
    expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/reviews/update-diff")).toBe(true);
  });
  expect(homeUi.refreshing).toBe(false);
});

test("Home shows provider recovery and Retry without leaking tokens", async () => {
  const payload = {
    connections: [
      {
        provider: "azure-devops",
        host: "dev.azure.com",
        status: "login-required",
        recovery: "az login",
      },
      {
        provider: "github",
        host: "github.com",
        status: "connected",
        login: "octocat",
      },
    ],
  };
  const fetchSpy = vi.fn().mockResolvedValue({
    ok: true,
    statusText: "OK",
    json: async () => payload,
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-connection="azure-devops"]')?.textContent).toContain("az login");
  });
  expect(root.querySelector('[data-retry-connection="azure-devops"]')?.textContent).toBe("Retry");
  expect(root.querySelector('[data-connection="github"]')?.textContent).toContain("octocat");
  expect(root.textContent).not.toContain("gho_");
  expect(root.textContent).not.toContain("accessToken");
  (root.querySelector("[data-retry-connection='azure-devops']") as HTMLButtonElement).click();
  await tick();
  expect(fetchSpy.mock.calls.some((call) => (call[1] as RequestInit | undefined)?.method === "POST")).toBe(
    true,
  );
});

test("Home add and remove repository call the thin handler and never queue agent actions", async () => {
  const origin = {
    provider: "azure-devops" as const,
    host: "dev.azure.com",
    id: "ado-1",
    owner: "braidteam/BRAID",
    name: "braid-connection-designer",
    webUrl: "https://dev.azure.com/braidteam/BRAID/_git/braid-connection-designer",
    origin: true,
  };
  const github = {
    provider: "github" as const,
    host: "github.com",
    id: "1296269",
    owner: "octocat",
    name: "Hello-World",
    webUrl: "https://github.com/octocat/Hello-World",
    origin: false,
  };
  const candidate = {
    provider: "github" as const,
    host: "github.com",
    owner: "octocat",
    name: "Hello-World",
    webUrl: "https://github.com/octocat/Hello-World",
  };
  let rows = [origin];
  const fetchSpy = homeFetch((url, init) => {
    if (url === "/api/repositories" && (!init?.method || init.method === "GET")) {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ repositories: rows }),
      };
    }
    if (String(url).startsWith("/api/repositories/search")) {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ repositories: [candidate] }),
      };
    }
    if (url === "/api/repositories" && init?.method === "POST") {
      expect(JSON.parse(String(init.body))).toEqual({
        provider: "github",
        host: "github.com",
        owner: "octocat",
        name: "Hello-World",
      });
      rows = [origin, github];
      return {
        ok: true,
        statusText: "Created",
        json: async () => ({ repository: github }),
      };
    }
    if (String(url).startsWith("/api/repositories/") && init?.method === "DELETE") {
      rows = [origin];
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ ok: true }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-configured-repository="ado-1"]')?.textContent).toContain(
      "braid-connection-designer",
    );
    expect(root.querySelector('[data-configured-repository="ado-1"]')?.textContent).not.toContain(
      "braidteam/BRAID /",
    );
  });
  expect(root.querySelector('[data-configured-repository="ado-1"]')?.textContent).toContain("origin");
  (root.querySelector('[data-open-repo-menu="github"]') as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-add-repository="octocat/Hello-World"]')).toBeTruthy();
  });
  (root.querySelector('[data-add-repository="octocat/Hello-World"]') as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-configured-repository="1296269"]')?.textContent).toContain(
      "octocat / Hello-World",
    );
  });
  expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/actions")).toBe(false);
  (root.querySelector('[data-remove-repository="1296269"]') as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-confirm-remove="1296269"]')).toBeTruthy();
  });
  (root.querySelector('[data-confirm-remove="1296269"]') as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-configured-repository="1296269"]')).toBeNull();
  });
  expect(root.querySelector('[data-configured-repository="ado-1"]')).not.toBeNull();
});

test("Home shows duplicate repository errors from the handler", async () => {
  const candidate = {
    provider: "github" as const,
    host: "github.com",
    owner: "octocat",
    name: "Hello-World",
  };
  const fetchSpy = homeFetch((url, init) => {
    if (String(url).startsWith("/api/repositories/search")) {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ repositories: [candidate] }),
      };
    }
    if (url === "/api/repositories" && init?.method === "POST") {
      return {
        ok: false,
        statusText: "Conflict",
        json: async () => ({ error: "This repository is already configured" }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  (root.querySelector('[data-open-repo-menu="github"]') as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector("[data-repository-search]")).toBeTruthy();
    expect(root.querySelector('[data-add-repository="octocat/Hello-World"]')).toBeTruthy();
  });
  await addRepository(candidate);
  await vi.waitFor(() => {
    expect(root.querySelector('[data-add-error="github"]')?.textContent?.trim()).toBe(
      "This repository is already configured",
    );
  });
  // Only the provider of the failed add says so.
  expect(root.querySelector('[data-add-error="azure-devops"]')).toBeNull();
  expect(root.querySelector("[data-repository-error]")).toBeNull();
  expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/actions")).toBe(false);
});

test("failed searchable list keeps the home column controls", async () => {
  const fetchSpy = homeFetch((url) => {
    if (String(url).startsWith("/api/repositories/search")) {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          repositories: [],
          error: { code: "unavailable", message: "gh list failed" },
        }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(root.querySelector("[data-repository-error]")?.textContent).toBe("gh list failed");
  });
  expect(root.querySelector("[data-home-controls]")).toBeTruthy();
  expect(root.querySelector('[data-open-repo-menu="github"]')).toBeTruthy();
  expect(root.querySelector("[data-repository-search]")).toBeNull();
  expect(root.querySelector("[data-home-cards]")).toBeTruthy();
});

test("parallel repository loads keep busy and search errors until both finish", async () => {
  let resolveList: ((value: unknown) => void) | undefined;
  let resolveSearch: ((value: unknown) => void) | undefined;
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/repositories") {
      return new Promise((resolve) => {
        resolveList = resolve;
      });
    }
    if (String(url).startsWith("/api/repositories/search")) {
      return new Promise((resolve) => {
        resolveSearch = resolve;
      });
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(resolveList).toBeTypeOf("function");
    expect(resolveSearch).toBeTypeOf("function");
  });
  expect(homeUi.repositoryBusy).toBe(true);

  resolveSearch?.({
    ok: true,
    statusText: "OK",
    json: async () => ({
      repositories: [],
      error: { code: "unavailable", message: "gh list failed" },
    }),
  });
  await vi.waitFor(() => {
    expect(root.querySelector("[data-repository-error]")?.textContent).toBe("gh list failed");
  });
  expect(homeUi.repositoryBusy).toBe(true);

  resolveList?.({
    ok: true,
    statusText: "OK",
    json: async () => ({ repositories: [] }),
  });
  await vi.waitFor(() => {
    expect(homeUi.repositoryBusy).toBe(false);
  });
  expect(root.querySelector("[data-repository-error]")?.textContent).toBe("gh list failed");
  expect(root.querySelector("[data-home-controls]")).toBeTruthy();
});

test("Refresh stays enabled without an agent and does not queue actions", async () => {
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/catalog") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ skipped: false }),
      };
    }
    if (url === "/api/reviews") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          reviews: HOME_FIXTURE_DISCONNECTED.reviews,
          catalog: HOME_FIXTURE_DISCONNECTED.catalog,
          actions: HOME_FIXTURE_DISCONNECTED.actions,
          agentConnected: false,
          activeId: HOME_FIXTURE_DISCONNECTED.activeId,
          repositories: HOME_FIXTURE_DISCONNECTED.repositories,
        }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  host = document.createElement("div");
  document.body.appendChild(host);
  mounted = mount(AppShell, { target: host, props: { data: HOME_FIXTURE_DISCONNECTED } });
  await tick();
  const button = host.querySelector("[data-queue-refresh]") as HTMLButtonElement;
  expect(button.disabled).toBe(false);
  button.click();
  await vi.waitFor(() => {
    expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/catalog")).toBe(true);
  });
  await vi.waitFor(() => {
    expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/reviews/update-diff")).toBe(true);
  });
  expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/actions")).toBe(false);
  expect(host.querySelector(".home-card-title")?.textContent).toBe("Current work");
});

test("failed catalog refresh keeps prior Home cards and shows the existing error line", async () => {
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/catalog") {
      return {
        ok: false,
        statusText: "Internal Server Error",
        json: async () => ({ error: "listRepositories failed" }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await tick();
  (root.querySelector("[data-queue-refresh]") as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector("[data-refresh-error]")?.textContent).toBe("listRepositories failed");
  });
  expect(root.querySelector(".home-card-title")?.textContent).toBe("Current work");
  expect(homeUi.refreshing).toBe(false);
  expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/actions")).toBe(false);
});

test("stale Home focus refreshes after 60 seconds and skips inside the window", async () => {
  let now = Date.parse("2026-09-16T12:00:00.000Z");
  vi.spyOn(Date, "now").mockImplementation(() => now);
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => "visible",
  });
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/catalog") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ skipped: false }),
      };
    }
    if (url === "/api/reviews") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          reviews: HOME_FIXTURE.reviews,
          catalog: HOME_FIXTURE.catalog,
          actions: [],
          agentConnected: true,
          activeId: HOME_FIXTURE.activeId,
          repositories: [],
        }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await tick();
  await vi.waitFor(() => {
    expect(fetchSpy.mock.calls.filter(([url]) => url === "/api/catalog").length).toBeGreaterThan(0);
    expect(fetchSpy.mock.calls.filter(([url]) => url === "/api/reviews").length).toBeGreaterThan(0);
  });
  await vi.waitFor(() => {
    expect(homeUi.lastCatalogRefreshAt).not.toBeNull();
  });
  homeUi.lastCatalogRefreshAt = now;
  const before = fetchSpy.mock.calls.filter(([url]) => url === "/api/catalog").length;
  document.dispatchEvent(new Event("visibilitychange"));
  await tick();
  expect(fetchSpy.mock.calls.filter(([url]) => url === "/api/catalog")).toHaveLength(before);
  now += CATALOG_REFRESH_STALE_MS;
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.waitFor(() => {
    expect(fetchSpy.mock.calls.filter(([url]) => url === "/api/catalog")).toHaveLength(before + 1);
  });
  const focusBodies = fetchSpy.mock.calls
    .filter(([url]) => url === "/api/catalog")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
  expect(focusBodies.every((body) => body.reason === "focus")).toBe(true);
  expect(root.querySelector(".home-card-title")?.textContent).toBe("Current work");
});

test("manual refresh coalesced with focus still persists diffs", async () => {
  let resolveFocus: ((value: unknown) => void) | undefined;
  const fetchSpy = homeFetch((url) => {
    if (url === "/api/catalog") {
      return new Promise((resolve) => {
        resolveFocus = resolve;
      });
    }
    if (url === "/api/reviews") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          reviews: HOME_FIXTURE.reviews,
          catalog: HOME_FIXTURE.catalog,
          actions: [],
          agentConnected: true,
          activeId: HOME_FIXTURE.activeId,
          repositories: [],
        }),
      };
    }
    if (url === "/api/reviews/update-diff") {
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({ reviewId: "saved-current" }),
      };
    }
    return undefined;
  });
  vi.stubGlobal("fetch", fetchSpy);
  const root = renderHome();
  await vi.waitFor(() => {
    expect(resolveFocus).toBeTypeOf("function");
  });
  (root.querySelector("[data-queue-refresh]") as HTMLButtonElement).click();
  await tick();
  expect(homeFetchUrls(fetchSpy).filter((url) => url === "/api/reviews/update-diff")).toHaveLength(0);
  resolveFocus?.({
    ok: true,
    statusText: "OK",
    json: async () => ({ skipped: false }),
  });
  await vi.waitFor(() => {
    expect(homeFetchUrls(fetchSpy).some((url) => url === "/api/reviews/update-diff")).toBe(true);
  });
  expect(homeFetchUrls(fetchSpy).filter((url) => url === "/api/catalog")).toHaveLength(1);
  expect(
    fetchSpy.mock.calls
      .filter(([url]) => url === "/api/catalog")
      .map(([, init]) => JSON.parse(String((init as RequestInit).body))),
  ).toEqual([{ reason: "focus" }]);
});


const NOW = "2026-09-20T12:00:00.000Z";

function twoRepositories(): HomePageData {
  function snapshot(
    provider: "github" | "azure-devops",
    name: string,
    rows: Partial<CatalogPullRequest>[],
  ): CatalogSnapshot {
    const host = provider === "github" ? "github.com" : "dev.azure.com";
    const repository = {
      id: name,
      owner: "example-org",
      name,
      webUrl: `https://${host}/example-org/${name}`,
    };
    return {
      provider,
      host,
      repository,
      pullRequests: rows.map((row) => ({
        provider,
        host,
        repository,
        number: 1,
        title: "Untitled",
        webUrl: `${repository.webUrl}/pull/${row.number}`,
        sourceRef: "refs/heads/feature/hidden-branch",
        targetRef: "refs/heads/main",
        sourceCommit: SHA_C,
        targetCommit: SHA_C,
        isDraft: false,
        status: "active",
        author: "Grace",
        isReviewer: true,
        isAuthor: false,
        updatedAt: NOW,
        ...row,
      })),
    };
  }
  // The newest request is in the repository that was added last.
  const catalog = [
    snapshot("azure-devops", "ledger", [
      { number: 812, title: "Older request", updatedAt: "2026-09-19T12:00:00.000Z" },
      { number: 813, title: "My change", isReviewer: false, isAuthor: true, author: "Me Myself" },
    ]),
    snapshot("github", "orchard", [
      { number: 7, title: "Newest request", updatedAt: "2026-09-20T10:00:00.000Z" },
    ]),
  ];
  return {
    ...HOME_FIXTURE,
    catalog,
    reviews: catalog.flatMap((row) =>
      row.pullRequests.map((item) => ({
        id: `saved-${item.number}`,
        title: item.title,
        addedAt: NOW,
        base: SHA_C,
        head: SHA_C,
        syncKey: `${item.provider}:${item.host}:${item.repository.id}:${item.number}`,
      })),
    ),
  };
}

test("Home cards: newest first across repositories, one line of facts, the provider's own link", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  host = document.createElement("div");
  document.body.appendChild(host);
  mounted = mount(AppShell, { target: host, props: { data: twoRepositories() } });
  await tick();

  const toReview = homeSection(host, "To review");
  const cards = [...toReview.querySelectorAll(".home-card")];
  expect(cards.map((card) => card.querySelector(".home-card-title")?.textContent)).toEqual([
    "Newest request",
    "Older request",
  ]);
  expect(toReview.querySelector("summary .home-group-count")?.textContent).toBe("2");

  const facts = cards[0].querySelector(".home-card-meta")!;
  expect(facts.textContent).toBe("example-org / orchard #7, Grace, 2h2 hours ago");
  expect(facts.querySelector('[aria-hidden="true"]')?.textContent).toBe("2h");
  expect(facts.querySelector(".sr-only")?.textContent).toBe("2 hours ago");
  expect(cards[0].textContent).not.toContain("hidden-branch");

  const links = cards.map((card) => card.querySelector("a.host-link")!);
  expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
    "Open in GitHub",
    "Open in Azure DevOps",
  ]);
  expect(links.map((link) => link.querySelector("svg")?.getAttribute("class"))).toEqual([
    "gh-mark",
    "ado-mark",
  ]);

  const own = homeSection(host, "Your pull requests");
  expect(own.querySelector(".home-card-meta")?.textContent).toBe(
    "example-org / ledger #813, 0m0 minutes ago",
  );
});

test("a card shows Opening, Updating and the error message of its pull request", async () => {
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  const root = renderHome();
  await tick();
  const status = () =>
    root.querySelector('[data-open-review="saved-current"]')!.parentElement!.querySelector(
      ".home-card-status",
    )?.textContent;
  const key = "azure-devops:dev.azure.com:repo-1:1101";
  for (const [op, shown] of [
    [{ kind: "open" }, "Opening"],
    [{ kind: "update-diff" }, "Updating"],
    [{ kind: "open", error: "Sign in first" }, "Sign in first"],
  ] as const) {
    homeUi.diffOps = { [key]: op };
    await tick();
    expect(status()?.trim()).toBe(shown);
  }
});

// jsdom has the dialog element without its methods.
function stubDialog(): void {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

const orchard = {
  provider: "github" as const,
  host: "github.com",
  id: "gh-orchard",
  owner: "example-org",
  name: "orchard",
  webUrl: "https://github.com/example-org/orchard",
  origin: false,
};

async function openPanel(root: HTMLElement): Promise<HTMLDialogElement> {
  stubDialog();
  (root.querySelector("[data-open-repositories]") as HTMLButtonElement).click();
  await tick();
  return root.querySelector("dialog")!;
}

function press(target: Element): void {
  target.dispatchEvent(new Event("pointerdown", { bubbles: true }));
}

test("the Repositories button opens the panel, which the close button and a click outside close", async () => {
  vi.stubGlobal("fetch", homeFetch());
  const root = renderHome();
  await tick();
  const button = root.querySelector("[data-open-repositories]") as HTMLButtonElement;
  expect(button.textContent?.trim()).toBe("Repositories");
  expect(root.querySelector("dialog")!.open).toBe(false);
  expect(root.querySelector("dialog [data-home-controls]")).toBeTruthy();

  const dialog = await openPanel(root);
  const close = dialog.querySelector("[data-close-repositories]") as HTMLButtonElement;
  expect(dialog.open).toBe(true);
  expect(document.activeElement).toBe(close);
  close.click();
  await tick();
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(button);

  await openPanel(root);
  // A drag that starts inside and ends on the backdrop keeps the panel.
  press(dialog.querySelector("[data-ado-project]")!);
  dialog.click();
  await tick();
  expect(dialog.open).toBe(true);
  press(dialog);
  dialog.click();
  await tick();
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(button);
});

test("in the panel, a press elsewhere closes the add menu and the remove question", async () => {
  vi.stubGlobal(
    "fetch",
    homeFetch((url) =>
      url === "/api/repositories"
        ? { ok: true, statusText: "OK", json: async () => ({ repositories: [orchard] }) }
        : undefined,
    ),
  );
  const root = renderHome();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-remove-repository="gh-orchard"]')).toBeTruthy();
  });
  const dialog = await openPanel(root);
  const toggle = dialog.querySelector('[data-open-repo-menu="github"]') as HTMLButtonElement;
  const remove = dialog.querySelector('[data-remove-repository="gh-orchard"]') as HTMLButtonElement;

  toggle.click();
  await tick();
  press(dialog.querySelector("[data-repository-search]")!);
  await tick();
  expect(dialog.querySelector("[data-repository-search]")).toBeTruthy();
  press(dialog.querySelector("header")!);
  await tick();
  expect(dialog.querySelector("[data-repository-search]")).toBeNull();

  remove.click();
  await tick();
  press(dialog.querySelector('[data-confirm-remove="gh-orchard"]')!);
  await tick();
  expect(dialog.querySelector('[data-confirm-remove="gh-orchard"]')).toBeTruthy();
  press(dialog);
  await tick();
  expect(dialog.querySelector('[data-confirm-remove="gh-orchard"]')).toBeNull();

  // Closing the panel drops both.
  toggle.click();
  remove.click();
  await tick();
  (dialog.querySelector("[data-close-repositories]") as HTMLButtonElement).click();
  await tick();
  expect(dialog.querySelector("[data-repository-search]")).toBeNull();
  expect(dialog.querySelector('[data-confirm-remove="gh-orchard"]')).toBeNull();
});

test("Home names a signed-out provider that has a repository, until Try again works", async () => {
  let signedIn = false;
  const writeText = vi.fn().mockRejectedValueOnce(new Error("blocked")).mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  vi.stubGlobal(
    "fetch",
    homeFetch((url, init) => {
      if (url === "/api/repositories") {
        return { ok: true, statusText: "OK", json: async () => ({ repositories: [orchard] }) };
      }
      if (url !== "/api/connections") return undefined;
      if (init?.method === "POST") signedIn = true;
      return {
        ok: true,
        statusText: "OK",
        json: async () => ({
          connections: [
            signedIn
              ? { provider: "github", host: "github.com", status: "connected", login: "octocat" }
              : { provider: "github", host: "github.com", status: "login-required", recovery: "gh auth login" },
            // Signed out, with no repository.
            { provider: "azure-devops", host: "dev.azure.com", status: "login-required", recovery: "az login" },
          ],
        }),
      };
    }),
  );
  const root = renderHome();
  const notice = () => root.querySelector('[data-signed-out="github"]');
  await vi.waitFor(() => {
    expect(notice()).toBeTruthy();
  });
  expect(root.querySelector("dialog")!.open).toBe(false);
  expect(notice()!.closest("dialog")).toBeNull();
  expect(notice()!.textContent).toContain("GitHub is signed out: run gh auth login.");
  expect(root.querySelector('[data-signed-out="azure-devops"]')).toBeNull();
  expect(root.querySelector('dialog [data-connection="azure-devops"]')!.textContent).toContain("az login");

  const copy = notice()!.querySelector("[data-copy-command]") as HTMLButtonElement;
  expect(copy.getAttribute("aria-label")).toBe("Copy the command");
  copy.click();
  await vi.waitFor(() => {
    expect(notice()!.querySelector('[role="status"]')!.textContent).toBe("Could not copy");
  });
  copy.click();
  await vi.waitFor(() => {
    expect(notice()!.querySelector('[role="status"]')!.textContent).toBe("Copied");
  });
  expect(writeText).toHaveBeenLastCalledWith("gh auth login");

  (notice()!.querySelector("[data-try-again]") as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(notice()).toBeNull();
  });
});

test("the notice says signed out only for a sign-in that is missing or expired", async () => {
  const signedOut = "Azure DevOps is signed out: run az login.";
  const failed = "The Azure DevOps sign-in did not work. Try again, or run az login.";
  const ledger = { ...orchard, provider: "azure-devops" as const, host: "dev.azure.com" };
  let status = "";
  vi.stubGlobal(
    "fetch",
    homeFetch((url) => {
      const account = { provider: "azure-devops", host: "dev.azure.com", status, recovery: "az login" };
      const body =
        url === "/api/repositories"
          ? { repositories: [ledger] }
          : url === "/api/connections"
            ? { connections: [account] }
            : undefined;
      return body && { ok: true, statusText: "OK", json: async () => body };
    }),
  );
  for (const [next, sentence] of [
    ["login-required", signedOut],
    ["expired", signedOut],
    ["command-missing", failed],
    ["denied-scope", failed],
    ["timeout", failed],
    ["malformed", failed],
  ]) {
    status = next;
    const root = renderHome();
    await vi.waitFor(() => {
      expect(root.querySelector("[data-signed-out] p"), next).toBeTruthy();
    });
    const notice = root.querySelector("[data-signed-out]")!;
    expect(notice.querySelector("p")!.textContent?.replace(/\s+/g, " ").trim(), next).toBe(sentence);
    expect(notice.querySelector("code")!.textContent).toBe("az login");
    expect(notice.querySelector("[data-copy-command]")).toBeTruthy();
    expect(notice.querySelector("[data-try-again]")).toBeTruthy();
    unmount(mounted!);
    mounted = null;
    root.remove();
  }
});

test("the Repositories button is marked while a configured repository failed to sync", async () => {
  // The catalog keeps the failed snapshot of other-repo after the repository is removed.
  const failed = {
    provider: "azure-devops" as const,
    host: "dev.azure.com",
    id: "repo-2",
    owner: "braidteam/BRAID",
    name: "other-repo",
    webUrl: "https://dev.azure.com/braidteam/BRAID/_git/other-repo",
    origin: false,
  };
  // The same name in another project and on another host, both without an error.
  const namesakes = [
    { ...failed, id: "repo-3", owner: "braidteam/Other" },
    { ...failed, id: "repo-4", provider: "github" as const, host: "github.com" },
  ];
  let repositories = [failed, ...namesakes];
  vi.stubGlobal(
    "fetch",
    homeFetch((url, init) => {
      if (init?.method === "DELETE") repositories = namesakes;
      const body =
        url === "/api/repositories"
          ? { repositories }
          : url === "/api/reviews"
            ? { ...HOME_FIXTURE, repositories }
            : undefined;
      return body && { ok: true, statusText: "OK", json: async () => body };
    }),
  );
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = host;
  mounted = mount(AppShell, { target: root, props: { data: { ...HOME_FIXTURE, repositories } } });
  await tick();
  const button = root.querySelector("[data-open-repositories]")!;
  expect(button.querySelector(".refresh-dot")).toBeTruthy();
  expect(button.getAttribute("aria-label")).toBe("Repositories, a repository failed to sync");

  const remove = root.querySelector('[data-remove-repository="repo-2"]') as HTMLButtonElement;
  await vi.waitFor(() => {
    expect(remove.disabled).toBe(false);
  });
  remove.click();
  await tick();
  (root.querySelector('[data-confirm-remove="repo-2"]') as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(root.querySelector('[data-configured-repository="repo-2"]')).toBeNull();
  });
  expect(button.querySelector(".refresh-dot")).toBeNull();
  expect(button.getAttribute("aria-label")).toBe("Repositories");

  (root.querySelector("[data-queue-refresh]") as HTMLButtonElement).click();
  await vi.waitFor(() => {
    expect(homeUi.listed).not.toBeNull();
  });
  await tick();
  expect(button.querySelector(".refresh-dot")).toBeNull();
});

test("the kept error of a removed repository does not mark a healthy one with its name", async () => {
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  const message = "Could not refresh the PR list.";
  const healthy = {
    provider: "azure-devops" as const,
    host: "dev.azure.com",
    id: "ado-ledger",
    owner: "fabrikam/Widgets",
    name: "ledger-api",
    webUrl: "https://dev.azure.com/fabrikam/Widgets/_git/ledger-api",
    origin: false,
  };
  const snapshot = (repo: typeof healthy, error?: string): CatalogSnapshot => ({
    provider: repo.provider,
    host: repo.host,
    repository: { id: repo.id, owner: repo.owner, name: repo.name, webUrl: repo.webUrl },
    pullRequests: [],
    ...(error ? { error } : {}),
  });
  const show = async (repositories: (typeof healthy)[], catalog: CatalogSnapshot[]) => {
    if (mounted) unmount(mounted);
    host?.remove();
    host = document.createElement("div");
    document.body.appendChild(host);
    const data = { ...HOME_FIXTURE, reviews: [], catalog, repositories };
    mounted = mount(AppShell, { target: host, props: { data } });
    await tick();
    const button = host.querySelector("[data-open-repositories]")!;
    return {
      dot: Boolean(button.querySelector(".refresh-dot")),
      label: button.getAttribute("aria-label"),
      rowErrors: [...host.querySelectorAll("[data-configured-repository]")].map(
        (row) => row.querySelector("[data-catalog-error]")?.textContent,
      ),
      looseErrors: [...host.querySelectorAll("p[data-catalog-error]")].map((line) =>
        line.textContent?.trim(),
      ),
    };
  };

  for (const failed of [
    // The origin remote's older address of the same repository.
    { ...healthy, host: "fabrikam.visualstudio.com" },
    // Deleted at the host and created again.
    { ...healthy, id: "ado-ledger-before" },
  ]) {
    const catalog = [snapshot(failed, message), snapshot(healthy)];
    expect(await show([healthy], catalog)).toEqual({
      dot: false,
      label: "Repositories",
      rowErrors: [undefined],
      looseErrors: [],
    });
    expect(await show([healthy, failed], catalog)).toEqual({
      dot: true,
      label: "Repositories, a repository failed to sync",
      rowErrors: [undefined, message],
      looseErrors: [],
    });
    // Both failed and both removed: neither error is about a repository in the list.
    expect(await show([], [snapshot(failed, message), snapshot(healthy, message)])).toEqual({
      dot: false,
      label: "Repositories",
      rowErrors: [],
      looseErrors: [],
    });
  }
});

async function renderSearch() {
  vi.stubGlobal("fetch", homeFetch());
  const root = renderHome();
  await tick();
  const field = root.querySelector<HTMLInputElement>('.header-bar input[type="search"]')!;
  /** Changes the query before the browser reports which groups that opened or closed. */
  const typeFast = async (value: string) => {
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    await tick();
  };
  const type = async (value: string) => {
    await typeFast(value);
    await settleToggles();
  };
  const groups = () =>
    [...root.querySelectorAll<HTMLDetailsElement>(".home-group")].map((group) => ({
      title: group.querySelector("h2")!.textContent,
      count: group.querySelector(".home-group-count")!.textContent,
      open: group.open,
      cards: [...group.querySelectorAll(".home-card-title")].map((card) => card.textContent),
    }));
  return { root, field, type, typeFast, groups };
}

/** A details element reports a change of its open state one task later. */
async function settleToggles() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await tick();
}

const archive = (root: Element) => root.querySelector<HTMLDetailsElement>(".home-group.is-archived")!;

test("Home search leaves the matching cards under groups that count them", async () => {
  const { field, type, groups } = await renderSearch();
  expect(field.getAttribute("aria-label")).toBe("Search pull requests");
  const all = groups();

  await type("work ARCHIVED");
  expect(groups()).toEqual([
    { title: "Merged and closed", count: "1", open: true, cards: ["Archived work"] },
  ]);

  await type("#1102");
  expect(groups()).toEqual([
    { title: "Your pull requests", count: "1", open: true, cards: ["Outdated work"] },
  ]);

  await type("");
  expect(groups()).toEqual(all);
});

test("Merged and closed opens for a match and goes back, with nothing remembered", async () => {
  const { root, type } = await renderSearch();
  await settleToggles();
  const stored = localStorage.getItem(HOME_GROUPS_KEY);
  expect(archive(root).open).toBe(false);

  await type("work");
  expect(archive(root).open).toBe(true);
  await type("");
  expect(archive(root).open).toBe(false);
  expect(localStorage.getItem(HOME_GROUPS_KEY)).toBe(stored);

  // Closing it during a search holds for that query only.
  await type("work");
  archive(root).querySelector("summary")!.click();
  await settleToggles();
  expect(archive(root).open).toBe(false);
  await type("archived");
  expect(archive(root).open).toBe(true);
  await type("");
  expect(archive(root).open).toBe(false);
  expect(localStorage.getItem(HOME_GROUPS_KEY)).toBe(stored);
});

test("a group the reviewer closed opens for a match and closes again", async () => {
  localStorage.setItem(HOME_GROUPS_KEY, JSON.stringify({ "review-requests": false }));
  const { root, type } = await renderSearch();
  const first = () => root.querySelector<HTMLDetailsElement>(".home-group")!;
  expect(first().open).toBe(false);
  await type("current");
  expect(first().open).toBe(true);
  // Closed and reopened during the search, it still goes back.
  for (let click = 0; click < 2; click += 1) {
    first().querySelector("summary")!.click();
    await settleToggles();
  }
  await type("");
  expect(first().open).toBe(false);
  expect(JSON.parse(localStorage.getItem(HOME_GROUPS_KEY)!)["review-requests"]).toBe(false);
});

test("a group that left the page before its toggle was reported changes nothing", async () => {
  const { root, type, typeFast } = await renderSearch();
  await settleToggles();
  const stored = localStorage.getItem(HOME_GROUPS_KEY);

  // The search opened it, another query removed it, and the search was cleared.
  await typeFast("archived");
  await typeFast("current");
  await typeFast("");
  await settleToggles();
  expect(archive(root).open).toBe(false);
  expect(localStorage.getItem(HOME_GROUPS_KEY)).toBe(stored);

  // Closed for one query, it still opens for the next one that matches.
  await type("archived");
  archive(root).querySelector("summary")!.click();
  await typeFast("current");
  await typeFast("archived");
  await settleToggles();
  expect(archive(root).open).toBe(true);
});

test("without a match Home says so, and Clear search or Escape empties the field", async () => {
  const { root, field, type, groups } = await renderSearch();
  const all = groups();
  expect(root.querySelector("[data-clear-search]")).toBeNull();

  await type("zebra");
  expect(groups()).toEqual([]);
  expect(root.querySelector('[role="status"].home-search-none')?.textContent).toContain(
    "No pull request matches your search.",
  );
  expect(root.textContent).not.toContain("No reviews yet");
  const clear = root.querySelector<HTMLButtonElement>("[data-clear-search]")!;
  expect(clear.textContent).toBe("Clear search");
  clear.click();
  await tick();
  await settleToggles();
  expect(field.value).toBe("");
  expect(document.activeElement).toBe(field);
  expect(groups()).toEqual(all);

  await type("zebra");
  // This Escape cancels an accent or an input method. Safari marks it with key code 229 only.
  for (const composing of [{ isComposing: true }, { keyCode: 229 }]) {
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...composing });
    field.dispatchEvent(escape);
    await tick();
    expect(field.value).toBe("zebra");
    // Without this the browser would still empty the field.
    expect(escape.defaultPrevented).toBe(true);
  }
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await tick();
  await settleToggles();
  expect(field.value).toBe("");
  expect(groups()).toEqual(all);
});

test("Check tests the Azure DevOps organization and project only when it is pressed", async () => {
  const row = (organization: string, id: string) => ({
    provider: "azure-devops" as const,
    host: "dev.azure.com",
    id,
    owner: `${organization}/Widgets`,
    name: `ledger-${id}`,
    webUrl: `https://dev.azure.com/${organization}/Widgets/_git/ledger-${id}`,
    origin: false,
  });
  const repositories = [row("contoso", "old"), row("fabrikam", "new")];
  let answer: unknown = { repositories: [row("fabrikam", "found")] };
  const searches: string[] = [];
  vi.stubGlobal(
    "fetch",
    homeFetch((url) => {
      const body =
        url === "/api/repositories"
          ? { repositories }
          : url.startsWith("/api/repositories/search")
            ? (searches.push(url), answer)
            : undefined;
      return body && { ok: true, statusText: "OK", json: async () => body };
    }),
  );
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = host;
  mounted = mount(AppShell, { target: root, props: { data: { ...HOME_FIXTURE, repositories } } });
  const organization = root.querySelector("[data-ado-organization]") as HTMLInputElement;
  const check = root.querySelector("[data-check-ado]") as HTMLButtonElement;
  const result = root.querySelector("[data-ado-check], .ado-check [role='status']")!;
  const shown = () => result.textContent?.replace(/\s+/g, " ").trim();
  const type = async (value: string) => {
    organization.value = value;
    organization.dispatchEvent(new Event("input", { bubbles: true }));
    organization.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
  };
  await vi.waitFor(() => expect(shown()).toBe("1 repository"));
  expect(organization.value).toBe("fabrikam");
  expect(searches).toEqual(["/api/repositories/search?organization=fabrikam&project=Widgets"]);

  await type("nobody");
  expect(shown()).toBe("");
  expect(searches).toHaveLength(1);
  (root.querySelector('[data-open-repo-menu="azure-devops"]') as HTMLButtonElement).click();
  await tick();
  expect(root.querySelector(".repo-menu")?.textContent).toContain("Press Check first");

  answer = { repositories: [] };
  check.click();
  await vi.waitFor(() => expect(shown()).toContain("No repositories found"));
  expect(searches.at(-1)).toContain("organization=nobody");

  answer = {
    repositories: [],
    error: { code: "unavailable", message: "project does not exist", provider: "azure-devops" },
  };
  check.click();
  await vi.waitFor(() => expect(shown()).toBe("project does not exist"));
  expect(root.querySelector("[data-repository-error]")).toBeNull();

  await type(" ");
  check.click();
  await tick();
  expect(shown()).toBe("Fill in the organization and the project.");
  expect(searches).toHaveLength(3);
});
