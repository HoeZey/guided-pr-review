# 15-03 plan

Branch: feature/15-03-open-guide-with-description. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- Tabs are a list in src/lib/client/components/AppShell.svelte. The landing tab comes from reviewLandingTab and does not change.
- Description and commits come from diff.intent on the review page data. When intent.truncated is set, the commit list was cut, so show the count with a plus. Files and line counts come from diff.files, else from the guide. Branches come from the guide's source, else from its range. The author comes from the catalog entry with the same sync key; the guide itself has none.
- Use formatCopy for the description. It escapes HTML first. Other markdown shows as typed; do not add a markdown package.
- GuideView reads scroll position through readGuideSpy, which looks for .file.stage. The opening section must not break it: at the top of the page the first file stays current.
- Column width is the --chapter token, 300px today with 64px of padding. Mockup: 340px column, 36px gap, chapter title 24px, text 16px at line height 1.52; opening title 36px, facts 15px.

## Focused checks

```bash
npx vitest run src/lib/client/components/guide src/lib/client/components/shell.svelte.test.ts
npx vitest run --config vitest.ssr.config.ts src/lib/client/components src/routes
E2E_PORT=8793 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
