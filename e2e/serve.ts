// Starts the built app for the browser test: its own data folder, the given port,
// and gh and az stubs so no real sign-in is ever reached.
import { chmod, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { buildSeed } from "./seed.ts";

const port = process.env.E2E_PORT || "8790";
// One folder per port, emptied on every start, so runs do not pile up.
const root = join(tmpdir(), `guided-pr-review-e2e-${port}`);
const data = join(root, "data");
const bin = join(root, "bin");

await rm(root, { recursive: true, force: true });
await mkdir(data, { recursive: true });
await mkdir(bin, { recursive: true });
await writeFile(join(data, "reviews.json"), JSON.stringify(buildSeed(Date.now()), null, 2));
for (const command of ["gh", "az"]) {
  const stub = join(bin, command);
  await writeFile(stub, "#!/bin/sh\necho 'not logged in' >&2\nexit 1\n");
  await chmod(stub, 0o755);
}

process.env.GUIDED_PR_REVIEW_DATA = data;
process.env.PATH = `${bin}${delimiter}${process.env.PATH ?? ""}`;
process.env.HOST = "localhost";
process.env.PORT = port;

await import(new URL("../build/index.js", import.meta.url).href);
