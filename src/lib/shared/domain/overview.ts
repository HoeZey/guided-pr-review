import {
  type CatalogPullRequest,
  type CatalogSnapshot,
  type ConfiguredRepository,
  type OpenActionTarget,
} from "../contracts/catalog.ts";
import type { ReviewSummary } from "../contracts/persistence.ts";
import { pullRequestSyncKey } from "../contracts/provenance.ts";
import { repositoryKey } from "./catalog.ts";

export type GuideBookStatus = "grey" | "yellow" | "green";

export type ArchivedCardLabel = "Merged" | "Closed";

export type HomeCard = {
  id: string;
  title: string;
  /** Local changes only. A pull request card shows its number instead. */
  range: string | undefined;
  number?: number;
  author?: string;
  /** Source and target. Search matches them, the card does not show them. */
  branches: string[];
  isAuthor: boolean;
  /** Orders every group: the catalog date, else the date the review was added. */
  date: string;
  provider?: CatalogPullRequest["provider"];
  repository: { owner: string; name: string } | undefined;
  webUrl: string | undefined;
  /** What the grey and the yellow book put on the clipboard. */
  prompt: string;
  reviewId: string | undefined;
  hasGuide: boolean;
  outdated: boolean;
  archived: boolean;
  bookStatus: GuideBookStatus;
  archivedLabel?: ArchivedCardLabel;
  openTarget?: OpenActionTarget;
  additions?: number;
  deletions?: number;
};

export type HomeCardAction = "open-saved" | "queue-open" | "disabled-host";

export type HomeGroupId =
  | "review-requests"
  | "my-published-prs"
  | "my-draft-prs"
  | "other-saved-prs"
  | "local-ranges"
  | "archived";

export type HomeGroup = {
  id: HomeGroupId;
  title: string;
  cards: HomeCard[];
  collapsed?: boolean;
};

export type HomeOverview = {
  lastSynced: string | undefined;
  catalogErrors: {
    provider: CatalogSnapshot["provider"];
    host: string;
    id: string;
    owner: string;
    name: string;
    message: string;
  }[];
  groups: HomeGroup[];
};

/** The failed sync of a configured repository. The catalog also keeps errors of removed ones. */
export function repositoryCatalogError(
  errors: HomeOverview["catalogErrors"],
  repo: Pick<ConfiguredRepository, "provider" | "host" | "id">,
): HomeOverview["catalogErrors"][number] | undefined {
  return errors.find((entry) => repositoryKey(entry) === repositoryKey(repo));
}

export type OverviewView = { kind: "home" } | { kind: "review"; reviewId: string };

export const HOME_PATH = "/";

export function reviewPath(reviewId: string): string {
  return `/reviews/${encodeURIComponent(reviewId)}`;
}

export function reviewLandingTab(guide: { unchaptered?: boolean }): "guide" | "diff" {
  return guide.unchaptered ? "diff" : "guide";
}

export function guidePresentsWalkthrough(guide: { unchaptered?: boolean }): boolean {
  return !guide.unchaptered;
}

export const OUTDATED_WARNING =
  "This saved review is outdated. The pull request has new commits.";

export function reviewOutdatedWarning(
  review: Pick<ReviewSummary, "syncKey" | "sourceCommit">,
  catalog: readonly CatalogSnapshot[],
): string | undefined {
  if (!review.syncKey || !review.sourceCommit) return undefined;
  const item = catalogItemByKey(catalog, review.syncKey);
  if (!item || item.status !== "active") return undefined;
  return sourceCommitMoved(review.sourceCommit, item.sourceCommit)
    ? OUTDATED_WARNING
    : undefined;
}

export function homeCardAction(
  card: HomeCard,
  _agentConnected: boolean,
): HomeCardAction {
  if (card.reviewId) return "open-saved";
  if (card.openTarget) return "queue-open";
  return "disabled-host";
}

export function guideBookHover(status: GuideBookStatus): string {
  if (status === "grey") return "No guide yet. Copy the prompt";
  if (status === "yellow") return "Guide out of date. Copy the update prompt";
  return "Guide up to date";
}

/** The coding agent prompt that makes or updates the guide of a review. */
export function guidePrompt(review: {
  webUrl?: string;
  range?: string;
  base?: string;
  head?: string;
}): string {
  return `/guided-pr-review ${review.webUrl || review.range || `${review.base}...${review.head}`}`;
}

export function resolveOverviewView(
  pathname: string,
  reviewIds: readonly string[],
): OverviewView {
  const path = pathname.replace(/\/+$/, "") || "/";
  const match = /^\/reviews\/([^/]+)$/.exec(path);
  if (match) {
    const reviewId = decodeURIComponent(match[1]);
    if (reviewIds.includes(reviewId)) return { kind: "review", reviewId };
  }
  return { kind: "home" };
}

const AGE_UNITS = [
  { short: "w", word: "week", minutes: 7 * 24 * 60 },
  { short: "d", word: "day", minutes: 24 * 60 },
  { short: "h", word: "hour", minutes: 60 },
  { short: "m", word: "minute", minutes: 1 },
];

/** How old a card date is at now: short for the card, in full for a screen reader. */
export function cardAge(date: string, now: number): { short: string; full: string } | undefined {
  const then = Date.parse(date);
  if (Number.isNaN(then)) return undefined;
  const minutes = Math.max(0, Math.floor((now - then) / 60_000));
  const unit = AGE_UNITS.find((row) => minutes >= row.minutes) ?? AGE_UNITS[AGE_UNITS.length - 1];
  const count = Math.floor(minutes / unit.minutes);
  return {
    short: `${count}${unit.short}`,
    full: `${count} ${unit.word}${count === 1 ? "" : "s"} ago`,
  };
}

/** Compared as instants: the providers write their offsets and fractions differently. */
function timeOf(date: string): number {
  return Date.parse(date) || 0;
}

export function projectHomeCards(reviews: readonly ReviewSummary[]): HomeCard[] {
  return reviews.map((review) => {
    const hasGuide = !review.unchaptered;
    return {
      id: review.id,
      title: review.title,
      range: review.pullRequest ? undefined : parseThreeDot(review.range),
      number: review.pullRequest?.number,
      branches: review.pullRequest
        ? [review.pullRequest.sourceRef, review.pullRequest.targetRef].map(stripHeads)
        : (review.range?.split("...") ?? []).map((ref) => stripHeads(ref.trim())),
      isAuthor: false,
      date: review.addedAt,
      additions: review.additions,
      deletions: review.deletions,
      provider: review.pullRequest?.provider,
      repository: review.pullRequest
        ? {
            owner: review.pullRequest.repository.owner,
            name: review.pullRequest.repository.name,
          }
        : undefined,
      webUrl: review.pullRequest?.webUrl,
      prompt: guidePrompt({ ...review, webUrl: review.pullRequest?.webUrl }),
      reviewId: review.id,
      hasGuide,
      outdated: false,
      archived: false,
      bookStatus: guideBookStatus({ hasGuide, archived: false }),
    };
  });
}

const GROUP_TITLE: Record<HomeGroupId, string> = {
  "review-requests": "To review",
  "my-published-prs": "Your pull requests",
  "my-draft-prs": "Your drafts",
  "other-saved-prs": "Other saved",
  "local-ranges": "Local changes",
  archived: "Merged and closed",
};

function catalogCard(
  item: CatalogPullRequest,
  reviews: readonly ReviewSummary[],
  extra?: { archived?: boolean },
): HomeCard {
  const syncKey = pullRequestSyncKey(item);
  const review = reviews.find((row) => row.syncKey === syncKey);
  const archived = Boolean(extra?.archived);
  const hasGuide = Boolean(review?.id) && !review?.unchaptered;
  const outdated =
    !archived &&
    Boolean(review?.diffCommit) &&
    sourceCommitMoved(review?.sourceCommit, review!.diffCommit!);
  return {
    id: review?.id ?? syncKey,
    title: item.title,
    range: undefined,
    number: item.number,
    author: item.author,
    branches: [item.sourceRef, item.targetRef].map(stripHeads),
    isAuthor: item.isAuthor,
    date: item.updatedAt,
    additions: review?.additions,
    deletions: review?.deletions,
    provider: item.provider,
    repository: {
      owner: item.repository.owner,
      name: item.repository.name,
    },
    webUrl: item.webUrl,
    prompt: guidePrompt({ webUrl: item.webUrl }),
    reviewId: review?.id,
    hasGuide,
    outdated,
    archived,
    bookStatus: guideBookStatus({
      hasGuide,
      archived,
      reviewCommit: review?.sourceCommit,
      diffCommit: review?.diffCommit,
    }),
    ...(archived ? { archivedLabel: archivedCardLabel(item.status) } : {}),
    openTarget: {
      provider: item.provider,
      host: item.host,
      repository: item.repository,
      number: item.number,
    },
  };
}

function guideBookStatus(opts: {
  hasGuide: boolean;
  archived: boolean;
  reviewCommit?: string;
  diffCommit?: string;
}): GuideBookStatus {
  if (!opts.hasGuide) return "grey";
  if (opts.archived) return "green";
  if (opts.diffCommit && sourceCommitMoved(opts.reviewCommit, opts.diffCommit)) {
    return "yellow";
  }
  return "green";
}

function archivedCardLabel(
  status: CatalogPullRequest["status"],
): ArchivedCardLabel {
  return status === "completed" ? "Merged" : "Closed";
}

function isReviewRequest(item: CatalogPullRequest): boolean {
  return item.status === "active" && item.isReviewer && !item.isDraft;
}

function isAuthoredByMe(item: CatalogPullRequest): boolean {
  return item.status === "active" && item.isAuthor;
}

function isClosed(item: CatalogPullRequest): boolean {
  return item.status === "completed" || item.status === "abandoned" || item.status === "closed";
}

export function catalogItemByKey(
  catalog: readonly CatalogSnapshot[],
  key: string,
): CatalogPullRequest | undefined {
  for (const snapshot of catalog) {
    const item = snapshot.pullRequests.find((row) => pullRequestSyncKey(row) === key);
    if (item) return item;
  }
  return undefined;
}

export function sourceCommitMoved(
  reviewCommit: string | undefined,
  catalogCommit: string,
): boolean {
  return Boolean(reviewCommit && reviewCommit.toLowerCase() !== catalogCommit.toLowerCase());
}

/** True when an active reviewer or authored catalog PR has no saved review, no saved diff, or a newer source commit than the saved diff. */
export function catalogHasNewChanges(
  reviews: readonly ReviewSummary[],
  catalog: readonly CatalogSnapshot[],
): boolean {
  for (const snapshot of catalog) {
    for (const item of snapshot.pullRequests) {
      if (!(isReviewRequest(item) || isAuthoredByMe(item))) continue;
      const key = pullRequestSyncKey(item);
      const review = reviews.find((row) => row.syncKey === key);
      if (!review) return true;
      if (!review.diffCommit) return true;
      if (sourceCommitMoved(review.diffCommit, item.sourceCommit)) return true;
    }
  }
  for (const review of reviews) {
    if (!review.pullRequest || review.diffCommit) continue;
    const item = review.syncKey ? catalogItemByKey(catalog, review.syncKey) : undefined;
    if (item && isClosed(item)) continue;
    if (item && (isReviewRequest(item) || isAuthoredByMe(item))) continue;
    return true;
  }
  return false;
}

/** Open targets the refresh click should syncDiff for. */
export function homeDiffSyncTargets(
  reviews: readonly ReviewSummary[],
  catalog: readonly CatalogSnapshot[],
): OpenActionTarget[] {
  const seen = new Set<string>();
  const targets: OpenActionTarget[] = [];
  const push = (target: OpenActionTarget) => {
    const key = pullRequestSyncKey(target);
    if (seen.has(key)) return;
    seen.add(key);
    targets.push(target);
  };
  for (const snapshot of catalog) {
    for (const item of snapshot.pullRequests) {
      if (!(isReviewRequest(item) || isAuthoredByMe(item))) continue;
      push({
        provider: item.provider,
        host: item.host,
        repository: item.repository,
        number: item.number,
      });
    }
  }
  for (const review of reviews) {
    if (!review.pullRequest || review.diffCommit) continue;
    const item = review.syncKey ? catalogItemByKey(catalog, review.syncKey) : undefined;
    if (item && isClosed(item)) continue;
    const pr = review.pullRequest;
    push({
      provider: pr.provider,
      host: pr.host,
      repository: {
        id: pr.repository.id,
        owner: pr.repository.owner,
        name: pr.repository.name,
        webUrl: pr.webUrl,
      },
      number: pr.number,
    });
  }
  return targets;
}

export function projectHomeOverview(
  reviews: readonly ReviewSummary[],
  catalog: readonly CatalogSnapshot[],
): HomeOverview {
  const reviewRequests: HomeCard[] = [];
  const published: HomeCard[] = [];
  const drafts: HomeCard[] = [];
  const archivedItems: CatalogPullRequest[] = [];
  const placed = new Set<string>();
  for (const snapshot of catalog) {
    for (const item of snapshot.pullRequests) {
      const key = pullRequestSyncKey(item);
      if (isClosed(item)) {
        const review = reviews.find((row) => row.syncKey === key);
        if (review) {
          archivedItems.push(item);
          placed.add(key);
        }
        continue;
      }
      const review = reviews.find((row) => row.syncKey === key);
      if (!review) continue;
      if (isReviewRequest(item)) {
        reviewRequests.push(catalogCard(item, reviews));
        placed.add(key);
      } else if (isAuthoredByMe(item)) {
        (item.isDraft ? drafts : published).push(catalogCard(item, reviews));
        placed.add(key);
      }
    }
  }
  const otherSaved: HomeCard[] = [];
  const localRanges: HomeCard[] = [];
  for (const review of reviews) {
    if (review.syncKey && placed.has(review.syncKey)) continue;
    const item = review.syncKey ? catalogItemByKey(catalog, review.syncKey) : undefined;
    if (item) {
      otherSaved.push(catalogCard(item, reviews));
      continue;
    }
    const [card] = projectHomeCards([review]);
    if (review.pullRequest) otherSaved.push(card);
    else localRanges.push(card);
  }
  const groups: HomeGroup[] = [];
  const push = (id: HomeGroupId, cards: HomeCard[], collapsed = false) => {
    if (!cards.length) return;
    cards.sort((left, right) => timeOf(right.date) - timeOf(left.date));
    groups.push({
      id,
      title: GROUP_TITLE[id],
      cards,
      ...(collapsed ? { collapsed: true } : {}),
    });
  };
  const archived = archivedItems.map((item) => catalogCard(item, reviews, { archived: true }));
  push("review-requests", reviewRequests);
  push("my-published-prs", published);
  push("my-draft-prs", drafts);
  push("other-saved-prs", otherSaved);
  push("local-ranges", localRanges);
  push("archived", archived, true);
  const lastSynced = catalog
    .map((snapshot) => snapshot.syncedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const catalogErrors = catalog.flatMap((snapshot) =>
    snapshot.error
      ? [
          {
            provider: snapshot.provider,
            host: snapshot.host,
            id: snapshot.repository.id,
            owner: snapshot.repository.owner,
            name: snapshot.repository.name,
            message: snapshot.error,
          },
        ]
      : [],
  );
  return { lastSynced, catalogErrors, groups };
}

function matchesSearch(card: HomeCard, words: readonly string[]): boolean {
  const { repository } = card;
  // One field per line, so that a word cannot match across two of them.
  const text = [
    card.title,
    card.number ? `#${card.number}` : "",
    repository ? `${repository.owner}/${repository.name}` : "",
    card.author ?? "",
    ...card.branches,
  ]
    .join("\n")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

/** The groups holding only the cards that match every typed word. A blank query keeps them all. */
export function searchHomeGroups(groups: readonly HomeGroup[], query: string): HomeGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return groups
    .map((group) => ({ ...group, cards: group.cards.filter((card) => matchesSearch(card, words)) }))
    .filter((group) => group.cards.length > 0);
}

function parseThreeDot(range: string | undefined): string | undefined {
  if (!range) return undefined;
  const idx = range.indexOf("...");
  if (idx === -1) return undefined;
  const target = range.slice(0, idx).trim();
  const source = range.slice(idx + 3).trim();
  if (!target || !source) return undefined;
  return `${target} ← ${source}`;
}

export function stripHeads(ref: string): string {
  return ref.replace(/^refs\/heads\//i, "");
}
