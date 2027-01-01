import assert from "node:assert/strict";
import { test } from "node:test";
import { SDK_VERSION, Suprsonic, SuprsonicError } from "../dist/index.js";
import { readFileSync } from "node:fs";

const source = "https://example.org/v";
const media = "https://cdn.example.org/v.mp4";
const job = { job_id: "vdl_long" };
const pending = { success: true, data: { ...job, status: "processing", retry_after_seconds: 20 } };
const done = { success: true, data: { ...job, status: "done", download_url: media } };

function fixture(t, answers, asked = "video-download") {
  const calls = [];
  const delays = [];
  const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(SDK_VERSION, manifest.version);
  t.mock.method(globalThis, "setTimeout", (resolve, ms) => {
    delays.push(ms);
    resolve();
  });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://suprsonic.ai/v1/agent");
    const { capability, params } = JSON.parse(init.body);
    assert.equal(capability, asked);
    assert.equal(init.headers["User-Agent"], "suprsonic-js/" + SDK_VERSION);
    calls.push({ params, key: init.headers["Idempotency-Key"] });
    const answer = answers.shift();
    assert.ok(answer, "unexpected call after completion");
    return Response.json(answer, { status: answer.error?.status ?? 200 });
  });
  return { client: new Suprsonic("fixture"), calls, delays };
}

test("the start key protects retries of the start, every job check reads its current state", async (t) => {
  const { client, calls, delays } = fixture(t, [pending, pending, done, done]);
  const options = Object.freeze({ idempotencyKey: "test-start" });
  const result = await client.videoDownload(source, { wait: true }, options);
  assert.equal(result.data.download_url, media);
  assert.deepEqual(delays, [20000, 20000]);
  await client.videoDownload(source, {}, options);
  assert.deepEqual(calls, [
    { params: { url: source }, key: "test-start" },
    { params: job, key: undefined },
    { params: job, key: undefined },
    { params: { url: source }, key: "test-start" },
  ]);
});

test("background requests can exit between calls or poll without holding an HTTP connection", async (t) => {
  const { client, calls, delays } = fixture(t, [pending, done, pending, done]);
  const start = { url: source, background: true, format: "m4a" };
  const check = { ...job, background: true };
  const first = await client.videoDownload(start);
  assert.equal(first.data.job_id, job.job_id);
  assert.equal(calls.length, 1);
  assert.equal((await client.videoDownload(check)).data.download_url, media);
  assert.deepEqual(delays, []);
  const ready = await client.videoDownload(source, { format: "m4a", background: true, wait: true }, { idempotencyKey: "start" });
  assert.equal(ready.data.download_url, media);
  assert.deepEqual(calls.map(c => c.params), [start, check, start, check]);
  assert.deepEqual(calls.map(c => c.key), [undefined, undefined, "start", undefined]);
  assert.deepEqual(delays, [20000]);
});

test("a resumed job keeps the caller's poll interval and error policy", async (t) => {
  const { client, delays, calls } = fixture(t, [pending, { success: false, error: { status: 402, detail: "Out of credits" } }]);
  await assert.rejects(client.videoDownload({ ...job, wait: true, pollIntervalMs: 125 }, {}, {
    idempotencyKey: "resume", raiseOnError: true,
  }), (error) => error instanceof SuprsonicError && error.status === 402);
  assert.deepEqual(delays, [125]);
  assert.deepEqual(calls, [{ params: job, key: "resume" }, { params: job, key: undefined }]);
});

test("pending results remain available to callers that handle their own checks", async (t) => {
  const { client, calls, delays } = fixture(t, [pending, pending]);
  assert.equal((await client.videoDownload(source)).data.job_id, job.job_id);
  assert.equal((await client.videoDownload({ ...job, wait: true, maxWaitMs: 0 })).data.job_id, job.job_id);
  assert.equal(calls.length, 2);
  assert.deepEqual(delays, []);
});

test("videoInfo passes captions and caption_times and videoWatch passes url and options", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    seen.push(JSON.parse(init.body));
    return Response.json({ success: true, data: { ok: true }, credits_used: 1 });
  });
  const client = new Suprsonic("fixture");
  await client.videoInfo(source, { captions: "original", caption_times: true });
  await client.videoWatch(source, { end_seconds: 60 });
  await client.videoWatch(source, { end_seconds: 60, frame_times: [14.5], included_only: true });
  assert.deepEqual(seen, [
    { capability: "video-info", params: { url: source, captions: "original", caption_times: true } },
    { capability: "video-watch", params: { url: source, end_seconds: 60 } },
    { capability: "video-watch", params: { url: source, end_seconds: 60, frame_times: [14.5], included_only: true } },
  ]);
});

test("a part of a video is asked for by its seconds, and a job check asks for the job alone", async (t) => {
  const { client, calls } = fixture(t, [pending, done, done]);
  await client.videoDownload(source, { start_seconds: 0, end_seconds: 9.5, wait: true });
  await client.videoDownload({ url: source, start_seconds: 30, end_seconds: 36 });
  assert.deepEqual(calls.map(({ params }) => params), [
    { url: source, start_seconds: 0, end_seconds: 9.5 },
    job,
    { url: source, start_seconds: 30, end_seconds: 36 },
  ]);
});

test("a download sent to the caller's own storage is waited for until it has arrived", async (t) => {
  const there = (state) => ({ success: true, data: { ...done.data, upload: { state } } });
  const { client, calls } = fixture(t, [pending, there("waiting"), there("delivered")]);
  const put = "https://bucket.example.com/v.mp4?signature=1";
  const result = await client.videoDownload(source, { upload_url: put, upload_headers: { "x-tag": "a" }, wait: true });
  assert.equal(result.data.upload.state, "delivered");
  assert.deepEqual(calls.map(({ params }) => params), [{ url: source, upload_url: put, upload_headers: { "x-tag": "a" } }, job, job]);
});

test("a download with a webhook_url is asked for once and never waited for", async (t) => {
  const { client, calls } = fixture(t, [pending]);
  const result = await client.videoDownload(source, { webhook_url: "https://api.example.com/hooks/video", wait: true });
  assert.equal(result.data.status, "processing");
  assert.deepEqual(calls.map(({ params }) => params), [{ url: source, webhook_url: "https://api.example.com/hooks/video" }]);
});

test("a question about a long video is asked again, for the same source, until it is answered", async (t) => {
  const watching = { success: true, data: { status: "processing", source_job_id: "vdl_long", retry_after_seconds: 20 } };
  const answered = { success: true, data: { answer: "Long trunks [0:05].", moments: [{ time: "0:05", start_seconds: 5 }] } };
  const { client, calls, delays } = fixture(t, [watching, watching, answered, watching], "video-watch");
  const result = await client.videoWatch(source, { question: "What is cool?", wait: true }, { idempotencyKey: "first" });
  assert.equal(result.data.answer, "Long trunks [0:05].");
  assert.deepEqual(delays, [20000, 20000]);
  assert.deepEqual(calls.map((call) => [call.params, call.key]), [
    [{ url: source, question: "What is cool?" }, "first"],
    [{ url: source, question: "What is cool?", source_job_id: "vdl_long" }, undefined],
    [{ url: source, question: "What is cool?", source_job_id: "vdl_long" }, undefined],
  ]);
  const once = await client.videoWatch(source, { frames: 4 });
  assert.equal(once.data.status, "processing");
  assert.equal(calls.length, 4);
});
