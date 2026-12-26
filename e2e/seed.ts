// Invented data for the browser test. Never copy anything from data/ into this file.
import { StoreV1 } from "../src/lib/shared/contracts/persistence.ts";

export const SEED_REVIEWS = {
  guide: "seed-guide",
  outdated: "seed-outdated",
  noGuide: "seed-no-guide",
  guideLater: "seed-guide-later",
  own: "seed-own",
  draft: "seed-draft",
  merged: "seed-merged",
  local: "seed-local",
  manyChapters: "seed-many-chapters",
} as const;

const HOUR = 3_600_000;

const sha = (digit: string) => digit.repeat(40);

const orchard = {
  provider: "github",
  host: "github.com",
  id: "repo-orchard",
  owner: "example-org",
  name: "orchard",
  webUrl: "https://github.com/example-org/orchard",
} as const;

const ledger = {
  provider: "azure-devops",
  host: "dev.azure.com",
  id: "repo-ledger",
  owner: "fabrikam/Widgets",
  name: "ledger-api",
  webUrl: "https://dev.azure.com/fabrikam/Widgets/_git/ledger-api",
} as const;

// Added last, and holds the newest review request.
const lighthouse = {
  provider: "github",
  host: "github.com",
  id: "repo-lighthouse",
  owner: "example-org",
  name: "lighthouse",
  webUrl: "https://github.com/example-org/lighthouse",
} as const;

type Repository = typeof orchard | typeof ledger | typeof lighthouse;
type LineRow = ["context" | "added" | "removed", string];

function hunk(start: number, scope: string, rows: LineRow[]) {
  let oldLine = start;
  let newLine = start;
  const lines = rows.map(([type, content]) => ({
    type,
    content,
    ...(type === "added" ? {} : { oldLine: oldLine++ }),
    ...(type === "removed" ? {} : { newLine: newLine++ }),
  }));
  return {
    header: `@@ -${start},${oldLine - start} +${start},${newLine - start} @@ ${scope}`,
    oldStart: start,
    newStart: start,
    lines,
  };
}

function file(path: string, language: string, hunks: ReturnType<typeof hunk>[]) {
  const lines = hunks.flatMap((row) => row.lines);
  return {
    path,
    language,
    additions: lines.filter((line) => line.type === "added").length,
    deletions: lines.filter((line) => line.type === "removed").length,
    hunks,
  };
}

const rounding = file("src/checkout/totals/rounding.ts", "typescript", [
  hunk(1, "export function roundToCents", [
    ["context", "export function roundToCents(amount: number): number {"],
    ["removed", "  // Round half up, as the old till did."],
    ["added", "  // Round half even, as the ledger does."],
    ["removed", "  return Math.round(amount * 100) / 100;"],
    ["added", "  return bankersRound(amount * 100) / 100;"],
    ["context", "}"],
  ]),
  hunk(20, "function bankersRound", [
    ["context", "function bankersRound(value: number): number {"],
    ["added", "  const floor = Math.floor(value);"],
    ["added", '  const note = "ties go to the even neighbour";'],
    [
      "added",
      `  const explanation = ["${"a tie is rare but it adds up over a long day of small sales ".repeat(4)}"];`,
    ],
    ["context", "  return value - floor === 0.5 && floor % 2 === 0 ? floor : Math.round(value);"],
    ["context", "}"],
  ]),
  // Line numbers that grow from five to six digits.
  hunk(99_998, "function roundAll", [
    ["context", "function roundAll(amounts: number[]): number[] {"],
    ["removed", "  return amounts.map(Math.round);"],
    ["added", "  return amounts.map(roundToCents);"],
    ["context", "}"],
  ]),
]);

const invoice = file("src/checkout/invoice.py", "python", [
  hunk(10, "class Invoice:", [
    ["context", "    def total(self) -> Decimal:"],
    ["removed", '        return sum(line.amount for line in self.lines)  # "raw"'],
    ["added", "        return round_to_cents(sum(line.amount for line in self.lines))"],
    ["context", "        # Tax is applied later."],
  ]),
  // Line numbers that grow from four to five digits.
  hunk(9_998, "def print_totals", [
    ["context", "def print_totals(invoices):"],
    ["removed", "    print(sum(invoice.total() for invoice in invoices))"],
    ["added", "    for invoice in invoices:"],
    ["added", "        print(invoice.total())"],
    ["context", "    print(len(invoices))"],
  ]),
]);

const manifest = file("package.json", "json", [
  hunk(1, "", [
    ["context", "{"],
    ["removed", '  "version": "2.3.0",'],
    ["added", '  "version": "2.4.0",'],
    ["context", '  "private": true'],
    ["context", "}"],
  ]),
]);

// No diff, so its header shows no counts.
const lockfile = { path: "package-lock.json", stub: true };

const guideFiles = [rounding, invoice, manifest, lockfile];

// Two chapters share this file, so each leaves out lines that the other changes.
const roundingRule = file(rounding.path, rounding.language, rounding.hunks.slice(1));
const roundingHelper = file(rounding.path, rounding.language, rounding.hunks.slice(0, 1));

const twoChapters = [
  {
    id: "rounding",
    kind: "core",
    title: "Round half even at the till",
    why: "`roundToCents` now hands off to `bankersRound`, so **ties** go to the even cent. Each `invoice` uses it, and no `beacon` does. Read this chapter first.",
    files: [roundingRule, invoice, lockfile],
  },
  {
    id: "release",
    kind: "glue",
    title: "Release the change",
    // Only an unchanged line has the last term.
    why: "The version moves, and the helper behind `roundToCents`, which calls `bankersRound`, ships with it. The package stays `private`.",
    files: [roundingHelper, manifest, lockfile],
  },
];

// Long lists of chapters in the file headers.
const tenChapters = Array.from({ length: 10 }, (_, index) => ({
  id: `step-${index + 1}`,
  kind: "core",
  title: `Step ${index + 1}`,
  why: "One more place that calls `bankersRound`.",
  files: [rounding, lockfile],
}));

const smallFile = file("src/settings.ts", "typescript", [
  hunk(1, "", [
    ["context", "export const settings = {"],
    ["removed", "  retries: 2,"],
    ["added", "  retries: 3,"],
    ["context", "};"],
  ]),
]);

const oneChapter = [
  {
    id: "settings",
    kind: "core",
    title: "Retry once more",
    why: "The client retries three times.",
    files: [smallFile],
  },
];

export function buildSeed(now: number): StoreV1 {
  const ago = (hours: number) => new Date(now - hours * HOUR).toISOString();

  function hosted(input: {
    id: string;
    repository: Repository;
    number: number;
    title: string;
    hours: number;
    commit: string;
    /** The commit the guide was written for, when the pull request has moved on. */
    guideCommit?: string;
    chapters?: typeof twoChapters | typeof oneChapter;
    unchaptered?: boolean;
    isAuthor?: boolean;
    isDraft?: boolean;
    status?: "active" | "completed";
  }) {
    const { provider, host, id, owner, name, webUrl } = input.repository;
    const identity = { id, owner, name, webUrl };
    const prUrl =
      provider === "github"
        ? `${webUrl}/pull/${input.number}`
        : `${webUrl}/pullrequest/${input.number}`;
    const shared = {
      provider,
      host,
      repository: identity,
      number: input.number,
      webUrl: prUrl,
      sourceRef: `refs/heads/feature/change-${input.number}`,
      targetRef: "refs/heads/main",
      targetCommit: sha("0"),
    };
    const chapters = input.chapters ?? oneChapter;
    return {
      review: {
        id: input.id,
        addedAt: ago(input.hours + 1),
        guide: {
          version: 1,
          title: input.title,
          base: sha("0"),
          head: input.guideCommit ?? input.commit,
          ...(input.unchaptered ? { unchaptered: true } : {}),
          chapters,
          source: {
            kind: "pull-request",
            ...shared,
            sourceCommit: input.guideCommit ?? input.commit,
            providerContext:
              provider === "github"
                ? { kind: "github" }
                : {
                    kind: "azure-devops",
                    project: "Widgets",
                    firstComparingIteration: 1,
                    secondComparingIteration: 1,
                    changes: {},
                  },
          },
        },
        diff: {
          sourceCommit: input.commit,
          targetCommit: sha("0"),
          files: chapters === twoChapters ? guideFiles : [smallFile],
          intent: {
            description: "Rounds ties to the even cent, as the ledger does.",
            commits: [{ sha: input.commit, subject: input.title, body: "" }],
          },
        },
      },
      pullRequest: {
        ...shared,
        sourceCommit: input.commit,
        title: input.title,
        isDraft: input.isDraft ?? false,
        status: input.status ?? "active",
        author: input.isAuthor ? "you" : "sam-rivers",
        isReviewer: !input.isAuthor,
        isAuthor: input.isAuthor ?? false,
        updatedAt: ago(input.hours),
      },
    };
  }

  const rows = [
    hosted({
      id: SEED_REVIEWS.guide,
      repository: orchard,
      number: 41,
      title: "Round half even at the till",
      hours: 48,
      commit: sha("1"),
      chapters: twoChapters,
    }),
    hosted({
      id: SEED_REVIEWS.outdated,
      repository: ledger,
      number: 812,
      title: "Retry the ledger client three times",
      hours: 24,
      commit: sha("3"),
      guideCommit: sha("2"),
    }),
    hosted({
      id: SEED_REVIEWS.noGuide,
      repository: lighthouse,
      number: 7,
      title: "Add a retry to the beacon poller",
      hours: 1,
      commit: sha("4"),
      unchaptered: true,
    }),
    // reopen.spec.ts writes the guide of this one while the other tests run.
    hosted({
      id: SEED_REVIEWS.guideLater,
      repository: orchard,
      number: 43,
      title: "Retry the price list",
      hours: 60,
      commit: sha("a"),
      unchaptered: true,
    }),
    hosted({
      id: SEED_REVIEWS.own,
      repository: orchard,
      number: 38,
      title: "Cache the price list",
      hours: 72,
      commit: sha("5"),
      isAuthor: true,
    }),
    hosted({
      id: SEED_REVIEWS.draft,
      repository: lighthouse,
      number: 9,
      title: "Try a shorter poll interval",
      hours: 96,
      commit: sha("6"),
      isAuthor: true,
      isDraft: true,
    }),
    hosted({
      id: SEED_REVIEWS.merged,
      repository: ledger,
      number: 790,
      title: "Remove the old export",
      hours: 200,
      commit: sha("7"),
      status: "completed",
    }),
  ];

  const local = {
    id: SEED_REVIEWS.local,
    addedAt: ago(5),
    guide: {
      version: 1,
      title: "Tidy the logging",
      base: sha("8"),
      head: sha("9"),
      range: "main...feature/tidy-logging",
      repo: "orchard",
      chapters: oneChapter,
    },
  };

  const manyChapters = {
    ...local,
    id: SEED_REVIEWS.manyChapters,
    guide: { ...local.guide, title: "Round in ten steps", chapters: tenChapters },
    diff: { sourceCommit: sha("9"), targetCommit: sha("8"), files: [rounding, lockfile] },
  };

  const repositories = [orchard, ledger, lighthouse];

  return StoreV1.parse({
    version: 1,
    activeId: SEED_REVIEWS.guide,
    reviews: [...rows.map((row) => row.review), local, manyChapters],
    repositories: repositories.map((repository) => ({ ...repository, origin: false })),
    catalog: repositories.map(({ provider, host, id, owner, name, webUrl }) => ({
      provider,
      host,
      repository: { id, owner, name, webUrl },
      syncedAt: ago(1),
      pullRequests: rows.map((row) => row.pullRequest).filter((pr) => pr.repository.id === id),
    })),
    actions: [],
  });
}
