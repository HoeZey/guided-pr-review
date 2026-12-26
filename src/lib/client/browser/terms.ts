// The code terms of a chapter's explanation, found in the code next to it.
import { isDefinition, termMatches } from "$lib/shared/domain/guide-view";

const NAME = "term";

/** One match in the chapter's code. The range is built when it is used: painting replaces the text nodes. */
type Match = { line: HTMLElement; code: HTMLElement; start: number; end: number };

/** Every match in the order of the diff: in split layout, row by row and the old side first. */
function findTerm(section: HTMLElement, term: string): Match[] {
  return [...section.querySelectorAll<HTMLElement>(".file.stage .diff")].flatMap((diff) => {
    const panes = diff.classList.contains("split")
      ? [...diff.querySelectorAll(":scope > .split-pane")]
      : [diff];
    return panes
      .flatMap((pane) =>
        [...pane.querySelectorAll<HTMLElement>(".line")].map((line, row) => ({ line, row })),
      )
      .sort((a, b) => a.row - b.row)
      .flatMap(({ line }) => {
        const code = line.querySelector<HTMLElement>(":scope > .code");
        if (!code) return [];
        const found = termMatches(code.textContent ?? "", term, code.dataset.lang ?? "");
        return found.map((at) => ({ line, code, ...at }));
      });
  });
}

function rangeOf({ code, start, end }: Match): Range {
  const range = document.createRange();
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  let at = 0;
  let started = false;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const next = at + node.length;
    if (!started && start < next) {
      range.setStart(node, start - at);
      started = true;
    }
    if (end <= next) {
      range.setEnd(node, end - at);
      break;
    }
    at = next;
  }
  return range;
}

// The state of the page is kept from what each event says: Firefox updates :hover after it has sent the event.

/** The term under the pointer, also one that scrolled there while the pointer rests. */
let under: HTMLElement | null = null;
/** The term that the pointer moved onto and the term with the focus. The one that came last is at the end. */
const held = new Map<"pointer" | "focus", HTMLElement>();

/** The one active term of the page: the last one held, else the one under the pointer. */
const activeTerm = () =>
  [["under", under] as const, ...held]
    // A focused term counts only while its focus is visible, and one that was drawn again no longer does.
    .filter(([by, term]) => term?.isConnected && (by !== "focus" || term.matches(":focus-visible")))
    .pop()?.[1] ?? null;

let shown: HTMLElement | null = null;
let redrawn: MutationObserver | null = null;

/** Gives this term the active look and highlights its matches in its own chapter, in place of the last one. */
function show(term: HTMLElement | null): void {
  redrawn?.disconnect();
  shown?.classList.remove("active");
  shown = term;
  shown?.classList.add("active");
  const highlights = globalThis.CSS?.highlights;
  const section = shown?.closest<HTMLElement>(".guide-section");
  if (!highlights || !shown || !section) {
    highlights?.delete(NAME);
    return;
  }
  const found = findTerm(section, shown.textContent ?? "");
  highlights.set(NAME, new Highlight(...found.map(rangeOf)));
  // A line that is painted or redrawn while the term is shown gets new ranges.
  redrawn ??= new MutationObserver(() => show(activeTerm()));
  redrawn.observe(section, { childList: true, subtree: true });
}

/** Scrolls to the definition of the term, or to its first match. */
function follow(section: HTMLElement, term: string, open: (file: HTMLElement) => void): void {
  const found = findTerm(section, term);
  const match =
    found.find(
      ({ line, code, start }) =>
        !line.classList.contains("removed") && isDefinition(code.textContent ?? "", start),
    ) ?? found[0];
  const file = match?.line.closest<HTMLElement>(".file");
  if (!match || !file) return;
  open(file);
  match.line.scrollIntoView({ block: "center" });
  const scroller = match.line.closest<HTMLElement>(".split-pane, .diff")!;
  const range = rangeOf(match);
  const word = range.getBoundingClientRect?.();
  if (!word) return;
  const box = scroller.getBoundingClientRect();
  // The line numbers stay over the left edge of the code.
  const gutters = match.code.getBoundingClientRect().left - match.line.getBoundingClientRect().left;
  if (word.left < box.left + gutters || word.right > box.right) {
    scroller.scrollLeft += word.left - box.left - gutters - 40;
  }
}

function update(): void {
  const active = activeTerm();
  if (active !== shown) show(active);
}

function hold(by: "pointer" | "focus", term: HTMLElement | null): void {
  if (term !== (held.get(by) ?? null)) {
    held.delete(by);
    if (term) held.set(by, term);
  }
  update();
}

/** For a chapter: its term buttons highlight on hover and focus, and go to the code on a click. */
export function termLinks(section: HTMLElement, open: (file: HTMLElement) => void) {
  const termAt = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>("button.term") : null;

  const over = (event: PointerEvent) => {
    under = termAt(event.type === "pointerout" ? event.relatedTarget : event.target);
    hold("pointer", under === held.get("pointer") ? under : null);
  };
  // Scrolling sends no pointermove, so a term that lands under the pointer does not outrank the focus.
  const move = (event: PointerEvent) => hold("pointer", termAt(event.target));
  // The element stays the same when the window is left, and when a key makes its focus visible.
  const focus = () => hold("focus", termAt(document.activeElement));
  const click = (event: MouseEvent) => {
    const term = termAt(event.target);
    if (term) follow(section, term.textContent ?? "", open);
  };

  const listening = new AbortController();
  const { signal } = listening;
  for (const type of ["pointerover", "pointerout"] as const) section.addEventListener(type, over, { signal });
  section.addEventListener("pointermove", move, { signal });
  for (const type of ["focusin", "focusout", "keydown"] as const) section.addEventListener(type, focus, { signal });
  section.addEventListener("click", click, { signal });
  return {
    destroy() {
      listening.abort();
      if (section.contains(under)) under = null;
      for (const [by, term] of held) if (section.contains(term)) held.delete(by);
      update();
    },
  };
}
