# Guided PR review

A localhost app that shows a pull request with a reading guide. A coding agent
writes the guide, split into chapters, through the app's HTTP MCP. The app
stores and renders it, and never calls an LLM itself. SvelteKit 2, Svelte 5,
adapter-node, Zod contracts, JSON file store.

```bash
npm run dev                  # http://localhost:8765, MCP at POST /mcp
npm test                     # shared and server tests
npm run test:svelte          # component and SSR tests
npm run check:architecture   # import boundaries
npm run check:svelte         # types
npm run build:app            # production bundle
```

@CLAUDE.10x.md

## Product bounds

- The agent writes chapters. The app writes none by itself.
- Never put a personal access token in the app, the store, logs or Guide JSON.
  Credentials come from the gh and az command line tools.
- data/ is gitignored and holds real review data. Do not commit it, and do not
  copy its content into fixtures, docs or mockups.
- This repo is on GitHub (HoeZey/guided-pr-review). The Azure DevOps pull
  requests it shows belong to other products. Do not touch their Jira or their
  pull requests unless the user asks.

## Where work lives

- docs/README.md lists every PRD and explains its status values. PRDs 01 to 14
  live in docs/prds/ with stories in issues/, and stay there. Finish an open
  one in place.
- New features go in docs/features/<epic>-<slug>/, the 10x layout. Epic numbers
  continue at 15. A ticket key is <epic>-<story>, for example 15-01.
- Code that exists does not mean the PRD status is up to date. Check
  docs/prds/ against HEAD before starting its next story.
- The root CHANGELOG.md is the release changelog. docs/CHANGELOG.md is the
  ticket log that the 10x skills fill.
- /10x:upgrade overwrites docs/README.md with its own template. After an
  upgrade, restore our version from git before committing.

## Branches and commits

- Branches: feature/, bugfix/, hotfix/ or chore/, then <epic>-<story>-<slug>
  when there is a ticket, all lowercase. Example: feature/05-01-show-outcome.
- Commit subject: one line that starts with an imperative verb and says what
  changed. No feat: or fix: prefix, no ticket key, no trailing period. Add a
  body only when the subject does not carry the why.
- Each epic has one integration branch, for example feature/14-comment-rework.
  Squash an accepted story onto it with the subject
  Merged 05-01: Show the latest code-review outcome.
- Stories never merge straight to develop. An epic merges to develop after its
  integration checks and review pass.
- Promote develop to main only when the user asks. Do not push unless asked.

## Worktrees

- Worktrees you create by hand go in .worktrees/<epic>-<story>-<slug>. Older
  ones are still in .cursor/worktrees/. The 10x build skills use their own
  folder next to the repo.
- Do not switch branches in the user's main checkout.

## Code

Understand the problem first: read the code it touches and trace the real flow.
Then take the first of these that works:

1. Do not build it, if nobody needs it.
2. Reuse a helper or pattern that is already in this codebase.
3. Use the standard library, or a native platform feature.
4. Use a dependency that is already installed.
5. Write the minimum code that works.

- No abstraction, dependency or boilerplate that nobody asked for. Prefer
  deleting to adding, and boring to clever.
- Fix the root cause, not the symptom. Check every caller of the function you
  change, and fix the shared function once.
- When two options are the same size, take the one that handles edge cases.
- Never save effort on input validation at trust boundaries, error handling
  that prevents data loss, security, accessibility, or anything the user
  explicitly asked for.
- Logic that is not trivial leaves one small test behind.
- Mark deferred work with a TODO that names what is missing.

## Writing

No inline backticks in docs, comments or docstrings. Write supported_file_types,
not the same name wrapped in backticks. Fenced code blocks are fine. Files that
the 10x plugin generates are exempt.
