# 15-02 plan

Branch: feature/15-02-list-cards-newest-first. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- projectHomeOverview and projectHomeCards in src/lib/shared/domain/overview.ts decide groups, titles and order. HomeCard needs number, author, isAuthor, date and provider; the catalog pull request has all of them. Sort in one place, for every group.
- Keep the group ids. The collapsed state in local storage uses them.
- updatedAt from GitHub is the last update; from Azure DevOps it is the creation date. Both are fine, do not fetch more.
- The age is short in the card: 40m, 2h, 1d, 3w. Take the current time as an argument so tests can fix it. The server render and the browser may differ by a minute; avoid a hydration mismatch.
- Mockup sizes: page 960px wide, cards 10px apart, title 17px at weight 600, second line 14px.
- The repositories column stays next to the cards until 15-08.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/overview.test.ts
npx vitest run src/lib/client/components/home src/lib/client/components/shell.svelte.test.ts
npx vitest run --config vitest.ssr.config.ts src/lib/client/components/home
E2E_PORT=8792 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
