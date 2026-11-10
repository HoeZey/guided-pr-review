# Review resources issues

From [13 Review resources](../).

## Delivery graph

```text
01 Show the resources for this review
```

01 has no blockers. It is parallel with 12-01 Show the context for this
review. Resources are the docs and practices that explain what the change
uses. They do not wait on Context.

## Checks

A story runs only the focused checks named in that issue. The full suite
runs once when the wave lands on the program branch:

npm test, npm run test:svelte, npm run check:architecture.

No test calls a model.

## Status

- [01 Show the resources for this review](01-show-review-resources.md) — todo
