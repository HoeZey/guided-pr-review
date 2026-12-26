# 15-07 plan

Branch: feature/15-07-improve-file-tree. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- DiffView uses review.diff.files in raw order when there is a saved diff, and filesForDiff only without one. Sort both with compareDirPaths.
- Comments place threads by row index, so sort before rows reaches projectInlineThreads.
- The dots: GuideToc sets the hidden attribute, but .toc-anchor has display flex in global.css, which overrides it.
- bindReviewChrome handles j and k and already ignores keys typed in a field. Keep a test on that for the filter.
- fileTree returns nodes without counts. Pass a map of counts by path, as DiffView already does for ids.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/guide-view.test.ts
npx vitest run src/lib/client/components/code src/lib/client/components/diff src/lib/client/components/guide
E2E_PORT=8797 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
