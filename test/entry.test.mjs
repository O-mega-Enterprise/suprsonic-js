// The package loads the two ways a project loads one. Until 0.3.10 it had an "import" entry alone, so every CommonJS
// project (npm init's default, NestJS, TypeScript that compiles to require) got ERR_PACKAGE_PATH_NOT_EXPORTED.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import * as esm from "suprsonic";

const required = createRequire(import.meta.url)("suprsonic");

test("import and require give the same names", () => {
  assert.deepEqual(Object.keys(required).sort(), Object.keys(esm).sort());
  assert.equal(required.SDK_VERSION, esm.SDK_VERSION);
});

test("a client made with require calls the API", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ success: true, data: { content: "words" }, credits_used: 1 }));
  const client = new required.Suprsonic("omk_test");
  assert.deepEqual((await client.scrape("https://example.org")).data, { content: "words" });
  assert.equal(typeof client.videoDownload, "function");
});
