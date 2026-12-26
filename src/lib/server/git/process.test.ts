import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { createGitProcessRunner } from "./process.ts";

test("keeps a character whose bytes arrive in two chunks", async () => {
  const script = `
    const [first, second] = [Buffer.from([0xc3]), Buffer.from([0xa9])];
    process.stdout.write(first);
    process.stderr.write(first);
    setTimeout(() => { process.stdout.write(second); process.stderr.write(second); }, 100);
  `;
  const result = await createGitProcessRunner().run({
    argv: [process.execPath, "-e", script],
    cwd: tmpdir(),
    timeoutMs: 10_000,
    maxOutputBytes: 1024,
  });
  assert.equal(result.stdout, "é");
  assert.equal(result.stderr, "é");
});
