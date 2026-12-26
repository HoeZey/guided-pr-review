import { expect, test } from "vitest";
import { codeHeight, projectHunkLines } from "./project";

test("codeHeight adds up code rows, unchanged rows and hidden lines rows", () => {
  const context = (newLine: number) => ({ type: "context" as const, text: "x", oldLine: newLine, newLine });
  const lines = [context(1), context(2), context(3), { type: "add" as const, text: "y", newLine: 4 }];
  expect(codeHeight([projectHunkLines(lines, false).unified], 2)).toBe(4 * 20 + 2 * 28);
  // The three unchanged lines become one row.
  expect(codeHeight([projectHunkLines(lines, true).unified], 0)).toBe(24 + 20);
  expect(codeHeight([], 0)).toBe(0);
});
