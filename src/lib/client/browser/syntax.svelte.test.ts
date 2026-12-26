import { afterEach, expect, test } from "vitest";
import { paintLineHtml, resetSyntax, setHighlighterLoader, SYNTAX_THEMES } from "./syntax";

afterEach(resetSyntax);

// The changed-word surface is too strong for the comment colour, so a changed comment word
// is drawn in the text colour. Everything else keeps its syntax colour.
test.each([
  ["light", "slate-light", "#5C6880"],
  ["dark", "slate-dark", "#93A0BA"],
] as const)("%s: paints with %s and keeps a changed comment readable", async (theme, name, comment) => {
  const asked: string[] = [];
  setHighlighterLoader(async () => ({
    codeToTokens(_code, opts) {
      asked.push(opts.theme);
      return { tokens: [[{ content: "// old ", color: comment }, { content: "new", color: comment }]] };
    },
  }));
  const html = await paintLineHtml({
    content: "// old new",
    lang: "typescript",
    theme,
    lineType: "added",
    segments: [
      { text: "// old ", changed: false },
      { text: "new", changed: true },
    ],
  });
  expect(asked).toEqual([name]);
  expect(html).toContain(`<span style="color:${comment}">// old </span>`);
  expect(html).toContain('<span class="word-add" style="color:var(--text)">new</span>');
  expect(SYNTAX_THEMES[theme].name).toBe(name);
});
