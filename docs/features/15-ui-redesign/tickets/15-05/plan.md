# 15-05 plan

Branch: feature/15-05-show-size-on-cards. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- reviewSummary in src/lib/shared/domain/reviews.ts builds the summary and already reads record.diff. ReviewSummary in the persistence contract is strict, so add the fields there as optional.
- The counting rule exists as fileDiffStats in the client's code/project.ts. Move it to the shared domain and use it on both sides, so a card and a file header never disagree.
- Show the numbers with DiffStats, which already hides zeros. Large numbers get a thousands separator on the card.
- Check the tools contract test and SKILL.md for the shape of list_reviews.

## Focused checks

```bash
npx tsx --test src/lib/shared/contracts/tools.test.ts src/lib/shared/domain/overview.test.ts src/lib/server/pages.test.ts src/lib/server/mcp/handler.test.ts
npx vitest run src/lib/client/components/home src/lib/client/components/shell.svelte.test.ts
E2E_PORT=8795 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
