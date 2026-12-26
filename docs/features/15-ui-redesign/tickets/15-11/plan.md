# 15-11 plan

Branch: feature/15-11-search-home. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- Match in the shared domain with a pure function over a card and the query. The card needs its branch names for this, even though it does not show them.
- Opening a group for a match must not be remembered: onSectionToggle in HomeView writes every toggle to local storage.
- The field sits in AppShell's header next to HomeActions, and the list is in HomeView. homeUi already shares state between them.
- Search stays in the page; do not put it in the address.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/overview.test.ts
npx vitest run src/lib/client/components/home src/lib/client/components/shell.svelte.test.ts
E2E_PORT=8801 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
