# 15-01 plan

Branch: feature/15-01-use-new-fonts-and-colours. Layout and sizes: [mockup](../../mockup.html).
What the mockup shows and the PRD does not name stays as it is in the app.

## Where it is today, and how to change it

- The fonts are in this feature's fonts folder, with their licences. Copy them to public/fonts and declare four faces, weight range 200 to 800, with the unicode ranges in fonts/README.md. No new package is needed. Remove the three Google Fonts links from src/app.html.
- Colours: src/styles/global.css already has tokens for both themes at the top. Keep the token names and change the values. Add a token only where the mockup separates two surfaces that share one today: the code background, the card hover, and the term highlight. The mockup's values are the two :root blocks at the start of its style element. Then replace the hard-coded colours further down in the file, for example #b8860b on the yellow book.
- Syntax: src/lib/client/browser/syntax.ts loads github-light and github-dark. Replace both with two small theme objects, five colours each: keyword, function, string, comment, number and constant. The mockup calls them --s-k, --s-f, --s-s, --s-c and --s-n. Update the theme names in HighlighterLike and the tests that use them.
- Browser test: add the script test:browser to package.json. In playwright.config.ts, start the built app with webServer on E2E_PORT, default 8790, with GUIDED_PR_REVIEW_DATA pointing at a temporary folder that a seed script fills. Put stub gh and az commands that exit with 1 first on its PATH, so both providers show as signed out.
- Seed data, all invented and parsed with StoreV1 before it is written: two GitHub repositories and one Azure DevOps repository; review requests whose newest one sits in the repository that was added last; one own pull request, one draft, one local range, one merged; one review with no guide, one with an outdated guide; one guide with two chapters that share a file, nested folders, a root file, code terms in the explanation, and a line wider than the screen. Dates are relative to the start of the test.
- Do not use anything from data/ for this. That folder holds real reviews.

## Focused checks

```bash
E2E_PORT=8791 npm run test:browser
npx vitest run --config vitest.ssr.config.ts src/lib/client/components src/routes
npx vitest run src/lib/client/components/code src/lib/client/browser
npm run check:svelte
```

check:svelte has two known errors in GuideView on the base. Do not add to them.
