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
        return Response.json({
          success: true,
          data: {
            email: "dev@example.com",
            plan: "Free",
            credits: 4,
            balance_usd: 0,
            billing_proof: {
              window_days: 30,
              calls_succeeded: 12,
              calls_failed: 3,
              credits_charged: 21,
              failed_credits_charged: 0,
              distinct_capabilities: 1,
            },
            topup_url: "https://suprsonic.ai/api/subscription/pack-pay/signed-tok",
            topup_offer: {
              kind: "credit_pack",
              id: "starter_500",
              price_usd: 9,
              credits: 500,
              recurring: false,
              url: "https://suprsonic.ai/api/subscription/pack-pay/signed-tok",
            },
          },
          credits_used: 0,
        });
      }
      if (String(url).includes("/v1/usage")) {
        return Response.json({
          success: true,
          data: {
            summary: {
              calls_total: 15,
              calls_succeeded: 12,
              calls_failed: 3,
              credits_charged: 21,
              failed_credits_charged: 0,
            },
            balance: { credits: 4, balance_usd: 0 },
          },
          credits_used: 0,
        });
      }
      return new Response("not found", { status: 404 });
    };

    assert.equal(await runCli(["--help"], { say: (m) => out.push(m), err: (m) => errOut.push(m) }), 0);
    assert.match(out.join("\n"), /npx suprsonic login/);
    assert.match(out.join("\n"), /npx suprsonic usage/);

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
    assert.match(out.join("\n"), /4 credits/);
    assert.match(out.join("\n"), /12 succeeded \(21 cr\), 3 failed \(0 cr charged\)/);
    assert.match(out.join("\n"), /pack-pay\/signed-tok/);

    out.length = 0;
    assert.equal(await runCli(["status"], { say: (m) => out.push(m), err: (m) => errOut.push(m), fetchImpl: fakeFetch }), 0);
    assert.match(out.join("\n"), /dev@example\.com, Free, 4 credits/);
    assert.match(out.join("\n"), /pack-pay\/signed-tok/);

    out.length = 0;
    assert.equal(await runCli(["usage", "--days", "14"], { say: (m) => out.push(m), err: (m) => errOut.push(m), fetchImpl: fakeFetch }), 0);
    assert.match(out.join("\n"), /Succeeded: 12 calls \(21 credits charged\)/);
    assert.match(out.join("\n"), /Failed:\s+3 calls \(0 credits charged/);

    out.length = 0;
    assert.equal(await runCli(["logout"], { say: (m) => out.push(m), err: (m) => errOut.push(m) }), 0);
    assert.equal(savedKey(), "");
  }),
);

test(
  "status shows email confirmation action instead of buy link when welcome_credits awaits confirmation",
  withTempConfig(async () => {
    saveKey("omk_pending");
    const out = [];
    const fakeFetch = async (url) => {
      if (String(url).endsWith("/v1/account")) {
        return Response.json({
          success: true,
          data: {
            email: "new@example.com",
            plan: "Free",
            credits: 0,
            balance_usd: 0,
            welcome_credits: {
              status: "confirm_email",
              credits: 25,
              email: "new@example.com",
              action_url: "https://suprsonic.ai/app/api",
            },
          },
          credits_used: 0,
        });
      }
      return new Response("not found", { status: 404 });
    };
    assert.equal(await runCli(["status"], { say: (m) => out.push(m), err: () => {}, fetchImpl: fakeFetch }), 0);
    const rendered = out.join("\n");
    assert.match(rendered, /confirm your email \(new@example\.com\) to unlock 25 free credits/i);
    assert.doesNotMatch(rendered, /buy_pack=/);
  }),
);

test("Suprsonic.account() unwraps the live {success, data} envelope", async () => {
  const { Suprsonic } = await import("../dist/index.js");
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/v1/account")) {
      return Response.json({
        success: true,
        data: { email: "sdk@example.com", plan: "Free", credits: 25, balance_usd: 0 },
        credits_used: 0,
      });
    }
    return new Response("not found", { status: 404 });
  };
  try {
    const client = new Suprsonic("omk_test", "https://suprsonic.ai");
    const acct = await client.account();
    assert.equal(acct.email, "sdk@example.com");
    assert.equal(acct.credits, 25);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("SuprsonicError attaches starter pack paymentUrl on HTTP 402", () => {
  const err = new SuprsonicError({ title: "Insufficient credits", status: 402, detail: "Out of credits" }, 402);
  assert.equal(err.status, 402);
  assert.match(String(err.paymentUrl), /buy_pack=starter_500/);
  assert.match(err.message, /buy_pack=starter_500/);
});

test(
  "usage reads live api_calls_credits field and resend triggers POST /v1/account/resend-confirmation",
  withTempConfig(async () => {
    saveKey("omk_live_shape");
    const out = [];
    const seen = [];
    const fakeFetch = async (url, init) => {
      seen.push({ url: String(url), method: init?.method || "GET" });
      if (String(url).includes("/v1/usage")) {
        return Response.json({
          success: true,
          data: {
            summary: {
              calls_total: 1761,
              calls_failed: 77,
              api_calls_credits: 1047,
              api_calls_usd: 0,
              failed_credits_charged: 0,
            },
            balance: { credits: 5, balance_usd: 0 },
          },
        });
      }
      if (String(url).endsWith("/v1/account/resend-confirmation")) {
        return Response.json({
          success: true,
          data: { result: "sent", email: "dev@example.com", credits: 25 },
        });
      }
      return new Response("not found", { status: 404 });
    };
    assert.equal(await runCli(["usage"], { say: (m) => out.push(m), err: () => {}, fetchImpl: fakeFetch }), 0);
    assert.match(seen[0].url, /\/v1\/usage\?days=7&limit=10$/);
    const usageText = out.join("\n");
    assert.match(usageText, /Succeeded: 1684 calls \(1047 credits charged\)/);
    assert.match(usageText, /Failed:\s+77 calls \(0 credits charged, billed only on success\)/);
    assert.match(usageText, /Balance:\s+5 credits/);

    const errOut = [];
    const code403 = await runCli(["usage", "--days", "30"], {
      say: () => {},
      err: (m) => errOut.push(m),
      fetchImpl: async () =>
        Response.json(
          { success: false, error: { status: 403, message: "Upgrade to Max to use extended API history." } },
          { status: 403 },
        ),
    });
    assert.equal(code403, 1);
    assert.match(errOut.join("\n"), /Upgrade to Max to use extended API history\. Pass --days 7/);

    out.length = 0;
    assert.equal(await runCli(["resend"], { say: (m) => out.push(m), err: () => {}, fetchImpl: fakeFetch }), 0);
    assert.match(out.join("\n"), /Confirmation link sent to your email \(dev@example\.com\)/);
    assert.equal(seen[1].method, "POST");
  }),
);

test(
  "topup fetches 1-click signed Stripe checkout links from /v1/account/topup",
  withTempConfig(async () => {
    saveKey("omk_topup_key");
    const out = [];
    const seenUrls = [];
    const fakeFetch = async (url) => {
      seenUrls.push(String(url));
      return Response.json({
        success: true,
        data: {
          plan: "Free",
          credits: 18,
          recommended: "starter_500",
          checkout_url: "https://suprsonic.ai/api/subscription/pack-pay/signed-dev",
          selected_offer: {
            id: "dev_29",
            alias: "dev",
            kind: "credit_pack",
            name: "Suprsonic Developer Pack",
            credits: 2500,
            price_usd: 29,
            url: "https://suprsonic.ai/api/subscription/pack-pay/signed-dev",
          },
          offers: [
            {
              id: "starter_500",
              alias: "starter",
              kind: "credit_pack",
              name: "Suprsonic Starter Pack",
              credits: 500,
              price_usd: 9,
              url: "https://suprsonic.ai/api/subscription/pack-pay/signed-starter",
            },
            {
              id: "dev_29",
              alias: "dev",
              kind: "credit_pack",
              name: "Suprsonic Developer Pack",
              credits: 2500,
              price_usd: 29,
              url: "https://suprsonic.ai/api/subscription/pack-pay/signed-dev",
            },
          ],
        },
      });
    };
    assert.equal(await runCli(["topup", "dev"], { say: (m) => out.push(m), err: () => {}, fetchImpl: fakeFetch }), 0);
    assert.match(seenUrls[0], /\/v1\/account\/topup\?source=cli-topup&pack=dev$/);
    const rendered = out.join("\n");
    assert.match(rendered, /Suprsonic Developer Pack.*2500 credits, \$29 once/);
    assert.match(rendered, /pack-pay\/signed-dev/);
    assert.doesNotMatch(rendered, /pack-pay\/signed-starter/);
  }),
);

test("the two standalone npm CLIs ship the same checkout command", () => {
  const other = new URL("../../suprsonic-ai-sdk/src/topup.ts", import.meta.url);
  if (fs.existsSync(other)) {
    assert.equal(fs.readFileSync(other, "utf8"), fs.readFileSync(new URL("../src/topup.ts", import.meta.url), "utf8"));
  }
});

test("topup shows the actual trial renewal and refuses ambiguous or incomplete checkouts", withTempConfig(async () => {
  saveKey("omk_test");
  const url = "https://suprsonic.ai/api/subscription/plan-pay/test";
  const selected_offer = {
    id: "trial", kind: "trial", name: "7-day Pro free trial", credits: 300, price_usd: 0,
    card_required: true, then_usd_per_month: 32, url,
  };
  const data = { selected_offer, checkout_url: url };
  let requests = 0;
  const lines = [];
  const options = {
    say: line => lines.push(line), err: () => {},
    fetchImpl: async () => { requests++; return Response.json({ success: true, data }); },
  };
  for (const args of [["--pack="], ["--pack"], ["--typo"], ["dev", "pro"], ["--pack", "--open"]]) {
    assert.equal(await runCli(["topup", ...args], options), 1);
  }
  assert.equal(requests, 0);
  assert.equal(await runCli(["topup", "--pack=trial"], options), 0);
  assert.match(lines.join("\n"), /card required, then \$32\/month unless canceled/);
  lines.length = 0;
  data.checkout_url = "https://suprsonic.ai/api/subscription/pack-pay/wrong";
  assert.equal(await runCli(["topup", "trial"], options), 1);
  data.checkout_url = url;
  delete selected_offer.then_usd_per_month;
  assert.equal(await runCli(["topup", "trial"], options), 1);
  delete data.selected_offer;
  assert.equal(await runCli(["topup"], options), 1);
  assert.deepEqual(lines, []);
}));
