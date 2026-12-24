/** One copy button: the word to confirm with, and whether the browser refused the clipboard. */
export function createCopier() {
  let word = $state<"" | "Copied" | "Could not copy">("");
  let refused = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  return {
    get word() {
      return word;
    },
    get refused() {
      return refused;
    },
    dismiss(): void {
      refused = false;
    },
    async copy(text: string): Promise<void> {
      let ok = true;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        ok = false;
      }
      refused = !ok;
      word = ok ? "Copied" : "Could not copy";
      clearTimeout(timer);
      timer = setTimeout(() => (word = ""), 1500);
    },
  };
}
