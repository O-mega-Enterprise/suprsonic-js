import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { GoogleSearch, TavilyClient, FirecrawlApp, SuprsonicError } from "../dist/index.js";

describe("Suprsonic TypeScript drop-in clients (SerpAPI, Tavily, Firecrawl)", () => {
  const originalFetch = globalThis.fetch;
  let calls = [];

  beforeEach(() => {
    calls = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.SUPRSONIC_API_KEY;
    delete process.env.SERPAPI_API_KEY;
    delete process.env.TAVILY_API_KEY;
    delete process.env.FIRECRAWL_API_KEY;
  });

  it("GoogleSearch routes GET /v1/serpapi/search.json with Bearer key", async () => {
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ organic_results: [{ title: "Suprsonic" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const res = await new GoogleSearch({ q: "best search api", api_key: "omk_serp_test", num: 5 }).getJson();
    assert.equal(res.organic_results[0].title, "Suprsonic");
    assert.equal(calls.length, 1);
    assert.ok(calls[0].url.startsWith("https://suprsonic.ai/v1/serpapi/search.json?"));
    assert.ok(calls[0].url.includes("q=best+search+api"));
    assert.ok(!calls[0].url.includes("api_key="));
    assert.equal(calls[0].init.headers.Authorization, "Bearer omk_serp_test");
  });

  it("TavilyClient search and extract route to /v1/tavily/*", async () => {
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ results: [{ url: "https://example.com" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new TavilyClient("omk_tavily_test");
    await client.search("ai agents 2027", { max_results: 3 });
    await client.extract("https://example.com");
    assert.equal(calls[0].url, "https://suprsonic.ai/v1/tavily/search");
    assert.equal(JSON.parse(calls[0].init.body).max_results, 3);
    assert.equal(calls[1].url, "https://suprsonic.ai/v1/tavily/extract");
    assert.deepEqual(JSON.parse(calls[1].init.body).urls, ["https://example.com"]);
  });

  it("FirecrawlApp scrapeUrl routes to /v1/firecrawl/v1/scrape", async () => {
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ success: true, data: { markdown: "# Hello" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const app = new FirecrawlApp({ apiKey: "omk_fc_test" });
    const res = await app.scrapeUrl("https://example.com", { formats: ["markdown"] });
    assert.equal(res.success, true);
    assert.equal(calls[0].url, "https://suprsonic.ai/v1/firecrawl/v1/scrape");
    assert.deepEqual(JSON.parse(calls[0].init.body), { url: "https://example.com", formats: ["markdown"] });
  });

  it("extracts signed 1-click pack-pay URL from compat HTTP 402 error message", async () => {
    const signedUrl = "https://suprsonic.ai/api/subscription/pack-pay/eyJ1c2VyIjoxfQ.sig_abc";
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            message: `Insufficient Suprsonic credits. Add 500 credits for $9: ${signedUrl}`,
          },
        }),
        { status: 402, headers: { "Content-Type": "application/json" } },
      );

    const client = new TavilyClient("omk_402_test");
    await assert.rejects(
      () => client.search("test"),
      (err) => {
        assert.ok(err instanceof SuprsonicError);
        assert.equal(err.status, 402);
        assert.equal(err.paymentUrl, signedUrl);
        assert.equal(err.alternativeAction, signedUrl);
        assert.ok(err.message.includes(signedUrl));
        return true;
      },
    );
  });
});
