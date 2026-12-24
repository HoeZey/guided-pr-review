# 15-09 plan

Branch: feature/15-09-say-how-many-lines-are-hidden. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- HunkHeader gets the header text only. Work out the rows in the shared domain, from the hunks of one file: the end of the previous hunk and the start of the next, on the new side. Lines carry oldLine and newLine; newStart is optional.
- chapter-refs.ts already cuts the section text out of a header, in sectionText. Reuse it.
- Which chapter owns hidden changes: compare with the same path's hunks in the other chapters. 15-06 adds the chapter numbers per path and the links.
- The file's total length is not stored, so the last row never has a number.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/guide-view.test.ts src/lib/shared/domain/chapter-refs.test.ts
npx vitest run src/lib/client/components/code src/lib/client/components/diff src/lib/client/components/guide
E2E_PORT=8799 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
