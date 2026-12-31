import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { MAX_COST_USD_HEADER, MAX_CREDITS_HEADER, Suprsonic } from "../dist/index.js";
import { runCli } from "../dist/login.js";
import * as testingEsm from "../dist/testing.js";

const testingCjs = createRequire(import.meta.url)("suprsonic/testing");
const START = { capability: "video-download", params: { url: "https://source.invalid/demo", background: true } };
const AUTH = { Authorization: "Bearer simulated", "Content-Type": "application/json" };

test("suprsonic/testing exports match across ESM and CommonJS and match Python SDK fixture", () => {
  assert.deepEqual(Object.keys(testingCjs).sort(), Object.keys(testingEsm).sort());

  const pyFixture = JSON.parse(
    fs.readFileSync(new URL("../../python-sdk/suprsonic/testing/video-download.json", import.meta.url), "utf8"),
  );
  const pyMp4 = fs.readFileSync(new URL("../../python-sdk/suprsonic/testing/simulated.mp4", import.meta.url));
  assert.deepEqual(testingEsm.VIDEO_DOWNLOAD_FIXTURE, pyFixture);
  assert.deepEqual(Buffer.from(testingEsm.simulatedMp4Bytes()), pyMp4);
});

test("startVideoTestServer enforces auth, payload checks, idempotency, single credit charge, and file download", async () => {
  const server = await testingEsm.startVideoTestServer("done");
  try {
    assert.ok(server.baseUrl.startsWith("http://127.0.0.1:"));

    assert.equal((await fetch(`${server.baseUrl}/simulated.mp4`)).status, 404);
    assert.equal(
      (await fetch(`${server.baseUrl}/v1/agent`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(START) })).status,
      401,
    );
    assert.equal(
      (await fetch(`${server.baseUrl}/v1/agent`, { method: "POST", headers: { Authorization: "Bearer simulated", "Content-Type": "text/plain" }, body: "{}" })).status,
      415,
    );
    assert.equal(
      (await fetch(`${server.baseUrl}/v1/agent`, { method: "POST", headers: AUTH, body: "{" })).status,
      400,
    );
    assert.equal(
      (await fetch(`${server.baseUrl}/v1/agent`, { method: "POST", headers: AUTH, body: JSON.stringify({ capability: "other" }) })).status,
      400,
    );

    const noBg = await fetch(`${server.baseUrl}/v1/agent`, {
      method: "POST",
      headers: AUTH,
      body: JSON.stringify({ capability: "video-download", params: { url: "https://source.invalid/demo" } }),
    });
    assert.equal(noBg.status, 400);
    assert.match((await noBg.json()).error.message, /background=true/);

    const first = await fetch(`${server.baseUrl}/v1/agent`, {
      method: "POST",
      headers: { ...AUTH, "Idempotency-Key": "start-1" },
      body: JSON.stringify(START),
    });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("x-suprsonic-simulation"), "true");
    const firstJson = await first.json();
    assert.equal(firstJson.credits_used, 0);

    const replay = await fetch(`${server.baseUrl}/v1/agent`, {
      method: "POST",
      headers: { ...AUTH, "Idempotency-Key": "start-1" },
      body: JSON.stringify(START),
    });
    assert.equal(replay.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(await replay.json(), firstJson);

    const pollParams = { job_id: firstJson.data.job_id, background: true };
    const mismatch = await fetch(`${server.baseUrl}/v1/agent`, {
      method: "POST",
      headers: { ...AUTH, "Idempotency-Key": "start-1" },
      body: JSON.stringify({ capability: "video-download", params: pollParams }),
    });
    assert.equal(mismatch.status, 422);
    assert.match((await mismatch.json()).error.message, /Idempotency-Key/);

    const wrongJob = await fetch(`${server.baseUrl}/v1/video/download`, {
      method: "POST",
      headers: AUTH,
      body: JSON.stringify({ job_id: "wrong", background: true }),
    });
    assert.equal(wrongJob.status, 422);

    const [a, b] = await Promise.all([
      fetch(`${server.baseUrl}/v1/video/download`, { method: "POST", headers: AUTH, body: JSON.stringify(pollParams) }).then((r) => r.json()),
      fetch(`${server.baseUrl}/v1/video/download`, { method: "POST", headers: AUTH, body: JSON.stringify(pollParams) }).then((r) => r.json()),
    ]);
    assert.deepEqual([a.credits_used, b.credits_used].sort((x, y) => x - y), [0, 3]);
    assert.ok(a.data.download_url.startsWith(`${server.baseUrl}/`));

    const file = await fetch(a.data.download_url);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get("content-type"), "video/mp4");
    const bytes = Buffer.from(await file.arrayBuffer());
    assert.equal(bytes.subarray(4, 8).toString("ascii"), "ftyp");
  } finally {
    await server.close();
  }
});

test("startVideoTestServer returns refusal scenarios cleanly", async () => {
  for (const [scenario, status] of [
    ["video_private", 422],
    ["insufficient_credits", 402],
  ]) {
    const server = await testingEsm.startVideoTestServer(scenario);
    try {
      const api = new Suprsonic(testingEsm.SIMULATED_API_KEY, server.baseUrl);
      const res = await api.videoDownload("https://source.invalid/mine", {
        background: true,
        wait: true,
        pollIntervalMs: 0,
      });
      assert.equal(res.success, false);
      assert.equal(res.error?.status, status);
      assert.equal(res.credits_used, 0);
      assert.equal((await fetch(`${server.baseUrl}/simulated.mp4`)).status, 404);
    } finally {
      await server.close();
    }
  }
});

test("Suprsonic validate() and spending cap headers enforce limits and validate inputs", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    seen.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    return Response.json({ success: true, data: { validated: true, executed: false }, credits_used: 0 });
  });

  const api = new Suprsonic("omk_test", "https://suprsonic.ai", { maxCredits: 0, maxCostUsd: 0 });
  const res = await api.validate("video-download", { url: "https://source.invalid/demo", background: true });
  assert.equal(res.success, true);
  assert.equal(seen[0].url, "https://suprsonic.ai/v1/agent/validate");
  assert.equal(seen[0].headers[MAX_CREDITS_HEADER], "0");
  assert.equal(seen[0].headers[MAX_COST_USD_HEADER], "0");
  assert.equal(seen[0].headers["Idempotency-Key"], undefined);

  await api.run("search", { query: "test" }, { maxCredits: 2, idempotencyKey: "k-1" });
  assert.equal(seen[1].headers[MAX_CREDITS_HEADER], "2");
  assert.equal(seen[1].headers["Idempotency-Key"], "k-1");

  assert.throws(() => new Suprsonic("omk_test", undefined, { maxCredits: -1 }), RangeError);
  assert.throws(() => new Suprsonic("omk_test", undefined, { maxCredits: 1.5 }), RangeError);
  assert.throws(() => new Suprsonic("omk_test", undefined, { maxCostUsd: Number.NaN }), RangeError);
});

test("CLI test-video offline saves MP4 without overwriting and ignores saved key", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "suprsonic-cli-video-"));
  const outFile = path.join(tmp, "sample.mp4");
  const prevKey = process.env.SUPRSONIC_API_KEY;
  process.env.SUPRSONIC_API_KEY = "invalid_key";
  try {
    const out = [];
    const err = [];
    const code = await runCli(["test-video", "--output", outFile], {
      say: (m) => out.push(m),
      err: (m) => err.push(m),
    });
    assert.equal(code, 0, err.join("\n"));
    const bytes = fs.readFileSync(outFile);
    assert.equal(bytes.subarray(4, 8).toString("ascii"), "ftyp");

    const code2 = await runCli(["test-video", "--output", outFile], {
      say: (m) => out.push(m),
      err: (m) => err.push(m),
    });
    assert.equal(code2, 1);
    assert.deepEqual(fs.readFileSync(outFile), bytes);
  } finally {
    if (prevKey === undefined) delete process.env.SUPRSONIC_API_KEY;
    else process.env.SUPRSONIC_API_KEY = prevKey;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("CLI test-video --check/--live and validate enforce explicit approval and never leak private checkout links", async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "suprsonic-cli-live-"));
  const prevKey = process.env.SUPRSONIC_API_KEY;
  process.env.SUPRSONIC_API_KEY = "omk_test";
  const requests = [];
  let receipt = {
    validated: true,
    executed: false,
    estimate: { min_credits: 3, max_credits: 3, max_usd: 0 },
    funding: { status: "covered", summary: "Up to 3 credits. Covered." },
  };

  t.mock.method(globalThis, "fetch", async (url, init) => {
    requests.push({ url: String(url), headers: init.headers, body: init.body });
    if (String(url).endsWith("/v1/agent/validate")) {
      return Response.json({ success: true, data: receipt, credits_used: 0 });
    }
    return Response.json(
      { success: false, error: { status: 422, code: "video_private", detail: "Private video" } },
      { status: 422 },
    );
  });

  try {
    const out = [];
    const err = [];
    const io = { say: (m) => out.push(m), err: (m) => err.push(m) };
    const outFile = path.join(tmp, "first.mp4");

    // Missing required flags for --live
    assert.equal(await runCli(["test-video", "--url", "https://source.invalid/t", "--live", "--output", outFile], io), 1);
    assert.equal(requests.length, 0);

    // --check validates without running
    assert.equal(await runCli(["test-video", "--url", "https://source.invalid/t", "--check"], io), 0);
    assert.equal(requests.length, 1);

    // --live blocked when max-credits < estimate
    assert.equal(
      await runCli(["test-video", "--url", "https://source.invalid/t", "--live", "--max-credits", "2", "--start-key", "k1", "--output", outFile], io),
      1,
    );

    // --live blocked on short balance without leaking private offer URL
    out.length = 0;
    receipt = {
      validated: true,
      executed: false,
      estimate: { min_credits: 3, max_credits: 3, max_usd: 0 },
      funding: { status: "short", summary: "Short 2 credits.", offer: { id: "starter_500", url: "PRIVATE_STRIPE_URL" } },
    };
    assert.equal(
      await runCli(["test-video", "--url", "https://source.invalid/t", "--live", "--max-credits", "3", "--start-key", "k1", "--output", outFile], io),
      1,
    );
    assert.ok(!out.join("\n").includes("PRIVATE_STRIPE_URL"));
    assert.ok(out.join("\n").includes("buy_pack=starter_500"));

    // --live proceeds when covered, sends exact body + start key + caps
    err.length = 0;
    receipt = {
      validated: true,
      executed: false,
      estimate: { min_credits: 3, max_credits: 3, max_usd: 0 },
      funding: { status: "covered", summary: "Covered." },
    };
    assert.equal(
      await runCli(["test-video", "--url", "https://source.invalid/t", "--live", "--max-credits", "3", "--start-key", "k1", "--output", outFile], io),
      1,
    );
    assert.match(err.join("\n"), /video_private/);
    const paths = requests.map((r) => new URL(r.url).pathname);
    assert.deepEqual(paths, ["/v1/agent/validate", "/v1/agent/validate", "/v1/agent/validate", "/v1/agent/validate", "/v1/agent"]);
    assert.equal(requests.at(-1).body, requests.at(-2).body);
    assert.equal(requests.at(-1).headers["Idempotency-Key"], "k1");
    assert.equal(requests.at(-1).headers[MAX_CREDITS_HEADER], "3");
    assert.equal(requests.at(-1).headers[MAX_COST_USD_HEADER], "0");

    // Generic validate command for any capability
    out.length = 0;
    assert.equal(await runCli(["validate", "search", '{"query":"test"}', "--max-credits", "5"], io), 0);
    assert.match(out.join("\n"), /Capability: search/);
  } finally {
    if (prevKey === undefined) delete process.env.SUPRSONIC_API_KEY;
    else process.env.SUPRSONIC_API_KEY = prevKey;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
