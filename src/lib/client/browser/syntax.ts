import {
  overlaySegments,
  type Painted,
  type Seg,
} from "$lib/shared/domain/guide-view";

const SYNTAX_LANGS = [
  "python",
  "javascript",
  "typescript",
  "tsx",
  "jsx",
  "json",
  "bash",
  "html",
  "css",
  "yaml",
  "markdown",
  "go",
  "rust",
  "java",
  "toml",
] as const;

export type SyntaxLang = (typeof SYNTAX_LANGS)[number];

// Five syntax colours per theme, none red or green: those mean deleted and added lines.
function slateTheme(
  type: "light" | "dark",
  text: string,
  background: string,
  colour: { keyword: string; function: string; string: string; comment: string; number: string },
) {
  const rule = (scope: string[], foreground: string) => ({ scope, settings: { foreground } });
  return {
    name: `slate-${type}` as const,
    type,
    fg: text,
    bg: background,
    comment: colour.comment,
    settings: [
      { settings: { foreground: text, background } },
      rule(["comment", "punctuation.definition.comment"], colour.comment),
      rule(["keyword", "storage", "entity.name.tag"], colour.keyword),
      rule(["entity.name.function", "support.function", "support.type.property-name"], colour.function),
      rule(["string"], colour.string),
      rule(["constant", "keyword.other.unit"], colour.number),
      rule(["meta.template.expression", "meta.embedded"], text),
    ],
  };
}

export const SYNTAX_THEMES = {
  light: slateTheme("light", "#1B2130", "#FFFFFF", {
    keyword: "#2F4FC4",
    function: "#6F3BB0",
    string: "#704D15",
    comment: "#5C6880",
    number: "#0B5C76",
  }),
  dark: slateTheme("dark", "#E8ECF4", "#141926", {
    keyword: "#9DB4FF",
    function: "#CBB4FF",
    string: "#DCC7A6",
    comment: "#93A0BA",
    number: "#8ED0E6",
  }),
};

type ThemeName = (typeof SYNTAX_THEMES)[keyof typeof SYNTAX_THEMES]["name"];

export type HighlighterLike = {
  codeToTokens(
    code: string,
    opts: { lang: SyntaxLang; theme: ThemeName },
  ): { tokens: { content: string; color?: string }[][] };
};

export type HighlighterLoader = () => Promise<HighlighterLike>;

export type PaintParams = {
  content: string;
  lang: string;
  theme: "light" | "dark";
  lineType: string;
  segments?: Seg[];
};

let loader: HighlighterLoader | null = null;
let highlighter: HighlighterLike | null = null;

export function setHighlighterLoader(next: HighlighterLoader | null): void {
  loader = next;
  highlighter = null;
}

export function resetSyntax(): void {
  loader = null;
  highlighter = null;
  bundled = null;
  loadedLangs.clear();
  loadingLangs.clear();
  paintSlots = 0;
}

function isSyntaxLang(lang: string): lang is SyntaxLang {
  return (SYNTAX_LANGS as readonly string[]).includes(lang);
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wordClassFor(lineType: string): string {
  if (lineType === "added") return "word-add";
  if (lineType === "removed") return "word-del";
  return "";
}

function paintedToHtml(tokens: Painted[], wordClass: string, comment?: string): string {
  return tokens
    .map((tok) => {
      const changed = Boolean(tok.changed && wordClass);
      const cls = changed ? ` class="${wordClass}"` : "";
      // The comment colour is too faint on the changed-word surface.
      const faint = changed && tok.color?.toUpperCase() === comment;
      const color = faint ? "var(--text)" : tok.color || "inherit";
      const style = comment ? ` style="color:${color}"` : "";
      return `<span${cls}${style}>${esc(tok.content)}</span>`;
    })
    .join("");
}

const langLoaders = {
  python: () => import("@shikijs/langs/python"),
  javascript: () => import("@shikijs/langs/javascript"),
  typescript: () => import("@shikijs/langs/typescript"),
  tsx: () => import("@shikijs/langs/tsx"),
  jsx: () => import("@shikijs/langs/jsx"),
  json: () => import("@shikijs/langs/json"),
  bash: () => import("@shikijs/langs/bash"),
  html: () => import("@shikijs/langs/html"),
  css: () => import("@shikijs/langs/css"),
  yaml: () => import("@shikijs/langs/yaml"),
  markdown: () => import("@shikijs/langs/markdown"),
  go: () => import("@shikijs/langs/go"),
  rust: () => import("@shikijs/langs/rust"),
  java: () => import("@shikijs/langs/java"),
  toml: () => import("@shikijs/langs/toml"),
};

type LoadableHighlighter = HighlighterLike & {
  loadLanguage: (...langs: SyntaxLang[]) => Promise<void>;
};

let bundled: Promise<LoadableHighlighter> | null = null;
const loadedLangs = new Set<string>();
const loadingLangs = new Map<string, Promise<void>>();
let paintSlots = 0;

function yieldPaintTurn(): Promise<void> {
  paintSlots += 1;
  if (paintSlots % 8 !== 0) return Promise.resolve();
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });
}

async function defaultHighlighter(lang: SyntaxLang): Promise<LoadableHighlighter> {
  if (!bundled) {
    bundled = (async () => {
      const { createBundledHighlighter } = await import("shiki/core");
      const { createJavaScriptRegexEngine } = await import("shiki/engine/javascript");
      const createHighlighter = createBundledHighlighter({
        langs: langLoaders,
        themes: {},
        engine: () => createJavaScriptRegexEngine(),
      });
      return createHighlighter({
        themes: [SYNTAX_THEMES.light, SYNTAX_THEMES.dark],
        langs: [],
      }) as Promise<LoadableHighlighter>;
    })();
  }
  const hl = await bundled;
  if (!loadedLangs.has(lang)) {
    let pending = loadingLangs.get(lang);
    if (!pending) {
      pending = hl.loadLanguage(lang).then(() => {
        loadedLangs.add(lang);
      });
      loadingLangs.set(lang, pending);
    }
    await pending;
  }
  return hl;
}

async function loadHighlighter(lang: SyntaxLang): Promise<HighlighterLike> {
  if (loader) {
    if (highlighter) return highlighter;
    highlighter = await loader();
    return highlighter;
  }
  return defaultHighlighter(lang);
}

export async function paintLineHtml(params: PaintParams): Promise<string | null> {
  if (!params.lang) return null;
  const wordClass = wordClassFor(params.lineType);
  if (!isSyntaxLang(params.lang)) {
    if (!params.segments?.length) return null;
    return paintedToHtml(
      overlaySegments([{ content: params.content }], params.segments),
      wordClass,
    );
  }
  try {
    const hl = await loadHighlighter(params.lang);
    await yieldPaintTurn();
    const theme = SYNTAX_THEMES[params.theme];
    const result = hl.codeToTokens(params.content, { lang: params.lang, theme: theme.name });
    const line = result.tokens[0] || [];
    if (!line.length) return null;
    return paintedToHtml(
      overlaySegments(
        line.map((tok) => ({ content: tok.content, color: tok.color })),
        params.segments,
      ),
      wordClass,
      theme.comment,
    );
  } catch {
    return null;
  }
}

function paintKey(params: PaintParams): string {
  return [
    params.lang,
    params.theme,
    params.lineType,
    params.content,
    JSON.stringify(params.segments ?? null),
  ].join("\0");
}

export function syntaxPaint(node: HTMLElement, params: PaintParams) {
  let current = paintKey(params);
  let gen = 0;

  function run(next: PaintParams): void {
    const thisGen = ++gen;
    const kick = () => {
      void paintLineHtml(next).then((html) => {
        if (thisGen !== gen || html == null) return;
        node.innerHTML = html;
      });
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(kick);
    else kick();
  }

  run(params);
  return {
    update(next: PaintParams) {
      const key = paintKey(next);
      if (key === current) return;
      current = key;
      run(next);
    },
    destroy() {
      gen += 1;
    },
  };
}
