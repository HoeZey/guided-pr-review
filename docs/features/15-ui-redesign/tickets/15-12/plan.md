# 15-12 plan

Branch: feature/15-12-copy-guide-prompt. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- One shared function builds the prompt from a card or a guide. Use webUrl for a pull request, else the range, else base and head joined with three dots.
- The labels are in guideBookHover: No guide yet. Copy the prompt; Guide out of date. Copy the update prompt; Guide up to date.
- The book is a span in HomeCard next to the card's link. It becomes a button for grey and yellow. If 15-03 is in, its guide state uses the same component.
- The empty page is GenerateGuideEmpty, which takes no properties today. GuideView has the guide.
- The icons come from @lucide/svelte. The mockup draws the dot as a circle on top of the book, with a gap in the card's colour around it.

## Focused checks

```bash
npx tsx --test src/lib/shared/domain/overview.test.ts
npx vitest run src/lib/client/components/home src/lib/client/components/shell.svelte.test.ts
npx vitest run src/lib/client/components/guide src/lib/client/components/shell.svelte.test.ts
E2E_PORT=8802 npm run test:browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
