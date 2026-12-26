import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Suprsonic, SuprsonicError, keyFilePath, saveKey, savedKey, signIn, SignInError } from "../dist/index.js";
import { runCli } from "../dist/login.js";

function withTempConfig(fn) {
  return async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "suprsonic-ts-test-"));
    const prevXdg = process.env.XDG_CONFIG_HOME;
    const prevKey = process.env.SUPRSONIC_API_KEY;
    process.env.XDG_CONFIG_HOME = tmp;
    delete process.env.SUPRSONIC_API_KEY;
    try {
      await fn(tmp);
    } finally {
      if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME;
      else process.env.XDG_CONFIG_HOME = prevXdg;
      if (prevKey === undefined) delete process.env.SUPRSONIC_API_KEY;
      else process.env.SUPRSONIC_API_KEY = prevKey;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  };
}

test(
  "saveKey writes mode 0600 and new Suprsonic() reads ~/.config/suprsonic/key automatically",
  withTempConfig(async () => {
    assert.equal(savedKey(), "");
    assert.throws(() => new Suprsonic(), /npx suprsonic login/);

    const saved = saveKey("omk_saved_from_device_login");
    assert.equal(saved, keyFilePath());
    assert.equal(savedKey(), "omk_saved_from_device_login");
    assert.equal(fs.statSync(saved).mode & 0o777, 0o600);

    let seenAuth = "";
    const client = new Suprsonic();
    const prevFetch = globalThis.fetch;
    globalThis.fetch = async (_url, init) => {
      seenAuth = init.headers.Authorization;
      return Response.json({ success: true, data: { ok: true }, credits_used: 1 });
    };
    try {
      const res = await client.run("search", { query: "test" });
      assert.equal(res.success, true);
      assert.equal(seenAuth, "Bearer omk_saved_from_device_login");
    } finally {
      globalThis.fetch = prevFetch;
    }
  }),
);

test(
  "signIn completes RFC 8628 device flow with slow_down handling",
  withTempConfig(async () => {
    let polls = 0;
    const sleeps = [];
    const lines = [];
    const fakeFetch = async (url) => {
      if (String(url).endsWith("/v1/oauth/device")) {
        return Response.json({
          device_code: "dev_123",
          user_code: "ABCD-EFGH",
          verification_uri_complete: "https://suprsonic.ai/device?code=ABCD-EFGH",
          token_endpoint: "https://suprsonic.ai/v1/oauth/token",
          interval: 1,
          expires_in: 60,
        });
      }
      polls += 1;
      if (polls === 1) return Response.json({ error: "authorization_pending" }, { status: 400 });
      if (polls === 2) return Response.json({ error: "slow_down" }, { status: 400 });
      return Response.json({ access_token: "omk_device_issued_key" });
    };

    const key = await signIn("suprsonic-js", (m) => lines.push(m), {
      fetchImpl: fakeFetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    assert.equal(key, "omk_device_issued_key");
    assert.deepEqual(sleeps, [1000, 1000, 6000]);
    assert.match(lines.join("\n"), /ABCD-EFGH/);
  }),
);

test(
  "signIn raises SignInError on access_denied",
  withTempConfig(async () => {
    const fakeFetch = async (url) => {
      if (String(url).endsWith("/v1/oauth/device")) {
        return Response.json({
          device_code: "dev_denied",
          user_code: "DENY-1234",
          verification_uri_complete: "https://suprsonic.ai/device?code=DENY-1234",
          token_endpoint: "https://suprsonic.ai/v1/oauth/token",
          interval: 1,
          expires_in: 60,
        });
      }
      return Response.json({ error: "access_denied", error_description: "User denied" }, { status: 400 });
    };
    await assert.rejects(
      () => signIn("suprsonic-js", () => {}, { fetchImpl: fakeFetch, sleep: async () => {} }),
      (err) => err instanceof SignInError && /User denied/.test(err.message),
    );
  }),
);

test(
  "runCli supports --help, login, status (with low-credit pack link), and logout",
  withTempConfig(async () => {
    const out = [];
    const errOut = [];
    const fakeFetch = async (url) => {
      if (String(url).endsWith("/v1/oauth/device")) {
        return Response.json({
          device_code: "dev_cli",
          user_code: "CLI1-2345",
          verification_uri_complete: "https://suprsonic.ai/device?code=CLI1-2345",
          token_endpoint: "https://suprsonic.ai/v1/oauth/token",
          interval: 1,
          expires_in: 60,
        });
      }
      if (String(url).endsWith("/v1/oauth/token")) {
        return Response.json({ access_token: "omk_cli_key" });
      }
      if (String(url).endsWith("/v1/account")) {
        return Response.json({ email: "dev@example.com", plan: "free", credits: 10, balance_usd: 0 });
      }
      return new Response("not found", { status: 404 });
    };

    assert.equal(await runCli(["--help"], { say: (m) => out.push(m), err: (m) => errOut.push(m) }), 0);
    assert.match(out.join("\n"), /npx suprsonic login/);

    out.length = 0;
    assert.equal(
      await runCli(["login"], {
        say: (m) => out.push(m),
        err: (m) => errOut.push(m),
        fetchImpl: fakeFetch,
        sleep: async () => {},
      }),
      0,
    );
    assert.equal(savedKey(), "omk_cli_key");
    assert.match(out.join("\n"), /dev@example\.com/);

    out.length = 0;
    assert.equal(await runCli(["status"], { say: (m) => out.push(m), err: (m) => errOut.push(m), fetchImpl: fakeFetch }), 0);
    assert.match(out.join("\n"), /buy_pack=starter_500/);

    out.length = 0;
    assert.equal(await runCli(["logout"], { say: (m) => out.push(m), err: (m) => errOut.push(m) }), 0);
    assert.equal(savedKey(), "");
  }),
);

test("SuprsonicError attaches starter pack paymentUrl on HTTP 402", () => {
  const err = new SuprsonicError({ title: "Insufficient credits", status: 402, detail: "Out of credits" }, 402);
  assert.equal(err.status, 402);
  assert.match(String(err.paymentUrl), /buy_pack=starter_500/);
  assert.match(err.message, /buy_pack=starter_500/);
});
