# 15-06 plan

Branch: feature/15-06-link-file-to-chapters. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- Chapter numbers are the ones the Guide shows, position plus one.
- splitPaths in src/lib/shared/domain/guide-view.ts already finds paths in more than one chapter. Add one function next to it that gives the chapter numbers per path, and use it for both tabs.
- FileHeader is shared by Guide and Diff, so pass the text and links in. GuideView already has jumpFile. From Diff: set the tab, then jump once Guide is visible, because a hidden element cannot be scrolled to.
- The link must not toggle the file.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/guide-view.test.ts
npx vitest run src/lib/client/components/code src/lib/client/components/diff src/lib/client/components/guide
E2E_PORT=8796 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
