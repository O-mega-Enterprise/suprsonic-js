# suprsonic

TypeScript SDK and CLI for [Suprsonic](https://suprsonic.ai). One API key, 28 capabilities for your AI agent.

## Test your app over HTTP (0 credits, no account)

Run a complete simulated background MP4 job locally (start, poll, and download a two-second test MP4) without signing up or spending credits:

```bash
npx suprsonic test-video --output sample.mp4
```

**Test your own worker in any language against a local server:**

```bash
npx suprsonic serve --port 8765
```

Point your client's base URL at `http://127.0.0.1:8765` with `Authorization: Bearer simulated`. The server binds to loopback only, enforces `background: true`, replays identical `Idempotency-Key` retries, rejects changed bodies on the same key with HTTP 422, and reports simulated credits once on first collection. Restart with `--scenario video_private` (HTTP 422) or `--scenario insufficient_credits` (HTTP 402) to verify your error paths.

For automated Node test suites (`node:test`, Vitest, Jest), start an isolated port per test:

```typescript
import { Suprsonic } from "suprsonic";
import { SIMULATED_API_KEY, startVideoTestServer } from "suprsonic/testing";

const server = await startVideoTestServer("done");
try {
  const api = new Suprsonic(SIMULATED_API_KEY, server.baseUrl);
  const res = await api.videoDownload("https://source.invalid/demo", { background: true, wait: true });
  console.log(res.data?.download_url, res.credits_used); // 3 simulated credits
} finally {
  await server.close();
}
```

## Validate any request before spending credits

Sign in with `npx suprsonic login` (25 free credits, no card) or set `SUPRSONIC_API_KEY`. Validate the exact request payload and spending caps against `POST /v1/agent/validate` for **0 credits**:

```bash
# Check a video download payload and balance (0 credits)
npx suprsonic test-video --check --url "$VIDEO_URL"

# Or validate any of the 28 capabilities with a spending cap (0 credits)
npx suprsonic validate search '{"query":"best agent apis","mode":"serp"}' --max-credits 2
```

In TypeScript, `client.validate()` catches misspelled parameters (`backgrond` instead of `background`), private/invalid destinations, and `maxCredits` / `maxCostUsd` cap violations before calling `client.run()`:

```typescript
import { Suprsonic } from "suprsonic";

const api = new Suprsonic(undefined, undefined, { maxCredits: 3, maxCostUsd: 0 });
const typo = await api.validate("video-download", { url: process.env.VIDEO_URL, backgrond: true });
console.log(typo.error); // catches misspelled "backgrond" at 0 credits

const check = await api.validate("video-download", { url: process.env.VIDEO_URL, background: true });
console.log(check.data?.estimate, check.data?.funding);
```

When ready to run one bounded live download, pass `--live`, `--max-credits`, and a unique `--start-key`:

```bash
npx suprsonic test-video --live --url "$VIDEO_URL" --max-credits 3 --start-key import-001 --output first.mp4
```

## Install

```bash
npm install suprsonic
```

## Quick sign-in (no copy-paste)

```bash
npx suprsonic login
```

Opens a one-click browser approval link, grants 25 free credits (no card), and saves your key to `~/.config/suprsonic/key` (mode `0600`). `new Suprsonic()`, `suprsonic-ai-sdk`, `suprsonic-mcp`, and `uvx suprsonic login` all share that saved key automatically. Check your live balance, email-confirmation status, and 30-day billing-on-success proof (`0 credits charged on failures`) anytime with `npx suprsonic status`, audit itemized deliveries with `npx suprsonic usage` (`0 credits`), or pass `SUPRSONIC_API_KEY` from [suprsonic.ai/get-api-key](https://suprsonic.ai/get-api-key?utm_source=npm&utm_medium=readme&utm_campaign=typescript_sdk).

## Add credits to the same account

Run `npx suprsonic topup` to see the recommended pack, or `npx suprsonic topup dev --open` to review the Developer pack in Stripe. The command costs no credits. Keep the link private. You confirm payment in Stripe and continue with the same API key. In code, use `await client.topup({ pack: "dev" })`.

## 1-Line Drop-In Clients (SerpAPI, Tavily, Firecrawl)

Keep your existing parser and response shape while consolidating onto one Suprsonic key (0 credits on failed calls, live 1-click Stripe top-up link on HTTP 402):

```typescript
import { GoogleSearch, TavilyClient, FirecrawlApp } from "suprsonic";

// Drop-in SerpAPI replacement ($3/1k from a prepaid balance)
const serp = await new GoogleSearch({ q: "best search api 2027" }).getJson();

// Drop-in Tavily replacement
const tavily = new TavilyClient();
const answers = await tavily.search("ai agent frameworks", { max_results: 5 });

// Drop-in Firecrawl replacement ($1-$5/1k Markdown scraping)
const firecrawl = new FirecrawlApp();
const page = await firecrawl.scrapeUrl("https://example.com", { formats: ["markdown"] });
```

## Usage

Works with `import` and with `require` (`const { Suprsonic } = require("suprsonic");`), in JavaScript and TypeScript.

```typescript
import { Suprsonic } from "suprsonic";

const client = new Suprsonic(); // reads SUPRSONIC_API_KEY or ~/.config/suprsonic/key from `npx suprsonic login`

// Verify key and check live credits + USD balance (0 credits)
const acct = await client.account();
console.log(acct.credits, acct.balance_usd);

// Search the web, Google Maps, Reviews, Scholar, Shopping, or News
const result = await client.search("latest AI funding rounds", { mode: "serp" });
console.log(result.data);

const maps = await client.googleMaps("specialty coffee in Austin", {
  ll: "@30.2672,-97.7431,13z",
});
console.log(maps.data);

// Read a YouTube video's or TikTok's captions (1 credit, 0 when none; $2 / 1,000 from a balance)
const caps = await client.videoInfo("https://www.youtube.com/watch?v=jNQXAC9IVRw", {
  captions: "original",
  caption_times: true,
});
console.log(caps.data?.captions);

// Or list the videos of a YouTube channel, playlist, or TikTok account
const videos = await client.videoInfo("https://www.tiktok.com/@nasa", { max_videos: 50 });

// Watch a video from its link (time-stamped frames + transcript)
const watched = await client.videoWatch("https://www.youtube.com/watch?v=jNQXAC9IVRw", { end_seconds: 60 });

// Or ask it something: the answer comes in words, with the times it rests on
const asked = await client.videoWatch("https://www.youtube.com/watch?v=jNQXAC9IVRw", {
  question: "What does he say about the elephants?",
  wait: true,
});
console.log(asked.data?.answer, asked.data?.moments);

// Download a public video or extract MP3 audio (with automatic long-video polling)
const dl = await client.videoDownload("https://www.youtube.com/watch?v=jNQXAC9IVRw", {
  quality: "720",
  format: "mp4",
  wait: true,
});
console.log(dl.data?.download_url);

// Or only some seconds of it. More parts of the same video that day are not charged again
const clip = await client.videoDownload("https://www.youtube.com/watch?v=jNQXAC9IVRw", {
  start_seconds: 4,
  end_seconds: 9,
  wait: true,
});

// A recording of hours (up to 12) can take 15 minutes: wait longer than the usual 2
const lecture = await client.videoDownload("https://www.youtube.com/watch?v=q0ocsiac9GA", {
  quality: "360",
  wait: true,
  maxWaitMs: 20 * 60_000,
});

// Or have the file's link sent to your own server when it is ready, signed, with nothing to wait for
// (https://suprsonic.ai/apis/video-download#webhook)
const job = await client.videoDownload("https://www.youtube.com/watch?v=q0ocsiac9GA", {
  webhook_url: "https://api.yourapp.com/hooks/video",
});

// Or straight into your own bucket: sign an address for one PUT with your storage's SDK, and send only that
const saved = await client.videoDownload("https://www.youtube.com/watch?v=jNQXAC9IVRw", {
  upload_url: presignedPutUrl,
  wait: true,
});

// Scrape a webpage into clean Markdown ($1 static / $5 JS-rendered per 1,000)
const page = await client.scrape("https://example.com", { mode: "standard" });
console.log(page.data?.content);

// Verify an email ($6 per 1,000) or find a verified work email ($40 per 1,000, misses free)
const check = await client.verifyEmail("patrick@stripe.com");
const email = await client.emails.find({
  first_name: "Patrick",
  last_name: "Collison",
  domain: "stripe.com",
});
console.log(check.data, email.data);

// Enrich a company by domain ($10 per 1,000)
const company = await client.companies.find({ domain: "stripe.com" });
console.log(company.data);

// Any of the 26 capabilities via .run()
const screenshot = await client.run("screenshot", { url: "https://example.com" });
```

## Downloads in short requests

A queue worker can start or check a whole file in one request, without a public callback.

```ts
function downloadStep(url: string, jobId?: string) {
  return jobId
    ? client.videoDownload({ job_id: jobId, background: true })
    : client.videoDownload(url, { format: "m4a", background: true });
}

const result = await downloadStep("https://www.youtube.com/watch?v=jNQXAC9IVRw");
console.log(result.success ? result.data : result.error);
```

When the result says `processing`, save the `job_id` and schedule the next call after `retry_after_seconds`. Each check uses the same account and `background` setting. Leave `wait` off so the worker can exit. On `done`, save the file from `download_url` within 24 hours of completion. The first handoff costs 3 credits for MP4 or 2 for M4A or MP3. Pending checks and repeat collections of the same job are free. For clips, use `webhook_url` or the regular download.

## Prepaid Packs & Keyless x402 / Stripe MPP

Start with 25 free credits at [suprsonic.ai/get-api-key](https://suprsonic.ai/get-api-key) (or try YouTube and TikTok captions with no account at [suprsonic.ai/youtube-transcript](https://suprsonic.ai/youtube-transcript?utm_source=npm&utm_medium=readme&utm_campaign=ts_sdk) and [suprsonic.ai/tiktok-transcript](https://suprsonic.ai/tiktok-transcript?utm_source=npm&utm_medium=readme&utm_campaign=ts_sdk)), then buy a one-time credit pack, valid for 12 months, starting at [$9 Starter Pack (500 credits)](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=npm&utm_medium=readme&utm_campaign=ts_sdk) or a [$25 prepaid volume balance](https://suprsonic.ai/get-api-key?buy_pack=balance_25&utm_source=npm&utm_medium=readme&utm_campaign=ts_sdk) ($2 / 1,000 video details and captions, 0 when a video has none). Autonomous agents can also call 26 endpoints ($0.01 to $0.09/call, including `/api/pay/video-download`, `/api/pay/subtitle`, and `/api/pay/stt`) with zero API key via [suprsonic.ai/pay-per-call](https://suprsonic.ai/pay-per-call) (`https://suprsonic.ai/openapi.json`).

## Response Format

Every method returns a unified response object:

```json
{
  "success": true,
  "data": {
    "results": [
      { "title": "OpenAI raises $6.6B", "url": "https://...", "snippet": "..." }
    ]
  },
  "error": null,
  "metadata": {
    "provider_used": "serperdev",
    "providers_tried": ["serperdev"],
    "response_time_ms": 1200,
    "request_id": "req_abc123"
  },
  "credits_used": 1
}
```

On failure, `success` is `false` and `error` contains the details (see below).

## Error Handling

```typescript
import { Suprsonic, SuprsonicError } from "suprsonic";

const client = new Suprsonic(); // reads SUPRSONIC_API_KEY from env (or pass "omk_your_key")

// Verify key and check live credits + USD balance (0 credits)
const acct = await client.account();
console.log(acct.credits, acct.balance_usd);

try {
  const result = await client.search("latest AI funding rounds");
  if (!result.success) {
    // API returned an error response
    console.error(result.error.detail);
    if (result.error.is_retriable) {
      // Safe to retry after the suggested delay
      await sleep(result.error.retry_after_seconds * 1000);
    }
  }
} catch (err) {
  if (err instanceof SuprsonicError) {
    console.error(err.status, err.detail);
  }
}
```

Error object structure:

```json
{
  "type": "billing_error",
  "title": "Insufficient credits",
  "status": 402,
  "detail": "Your account has 0 credits remaining. Add credits at https://suprsonic.ai/app/api.",
  "is_retriable": false,
  "retry_after_seconds": null,
  "error_category": "billing"
}
```

Error categories: `transient` (retry safe), `permanent` (bad request), `authentication` (invalid key), `billing` (out of credits).

## Agent Framework Examples

### OpenAI Function Calling

Use the `/v1/tools` endpoint to get Suprsonic capabilities as OpenAI-compatible function definitions:

```typescript
const toolRes = await fetch("https://suprsonic.ai/v1/tools?format=openai");
const tool = await toolRes.json();

// Pass as a single-element array to OpenAI
const completion = await openai.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Search for recent SpaceX launches" }],
  tools: [tool],
});
```

### Vercel AI SDK

Ready-made AI SDK tools ship as their own package, [`suprsonic-ai-sdk`](https://www.npmjs.com/package/suprsonic-ai-sdk) (AI SDK 5 or later). Each tool's description and arguments come
from Suprsonic's API registry, the same definitions its hosted MCP server gives a model.

```bash
npm install suprsonic-ai-sdk ai
```

```typescript
import { generateText, isStepCount } from "ai";
import { webSearch, scrape } from "suprsonic-ai-sdk";

const { text } = await generateText({
  model: "openai/gpt-5-mini",
  prompt: "What changed in the latest Next.js release? Read the release notes.",
  tools: { webSearch: webSearch(), scrape: scrape() },
  stopWhen: isStepCount(5),
});
```

The tools read `SUPRSONIC_API_KEY` (or pass `{ apiKey }`). Named tools: `webSearch` (Google web, News, Scholar,
Shopping, Maps places and reviews, or a written answer with citations), `scrape`, `research`, `screenshot`,
`enrichCompany`, `findEmail`, `verifyEmail`, `siteIntel`, `generateImage` and `transcribe`; `suprsonicTools()` gives
every capability, or `suprsonicTools({}, ["search", "scrape"])` only the ones named. A call that fails costs nothing,
and a key out of credits answers with a link to add them.

Get a key with 25 free credits at [suprsonic.ai/get-api-key](https://suprsonic.ai/get-api-key?utm_source=npm&utm_medium=readme&utm_campaign=ai_sdk).
Credits are bought once, with no subscription, and are valid for 12 months: [$99 for 9,000](https://suprsonic.ai/get-api-key?buy_pack=pro_99&utm_source=npm&utm_medium=readme&utm_campaign=ai_sdk),
[$250 for 23,000](https://suprsonic.ai/get-api-key?buy_pack=volume_250&utm_source=npm&utm_medium=readme&utm_campaign=ai_sdk),
a [$500 prepaid balance](https://suprsonic.ai/get-api-key?buy_pack=balance_500&utm_source=npm&utm_medium=readme&utm_campaign=ai_sdk) priced per 1,000 calls,
or [$9 for 500](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=npm&utm_medium=readme&utm_campaign=ai_sdk) to start.

## 1-Line Drop-In Replacements & Per-1,000 Prepaid Balance

Client code written for SerpAPI, Firecrawl, Hunter.io, ZeroBounce's /v2/validate, People Data Labs or BuiltWith requests can switch by changing one base URL (`SUPRSONIC_DROP_IN_URLS`) and passing your Suprsonic `omk_...` key. Suprsonic answers with that API's field names; some fields stay empty, and each guide at [suprsonic.ai/switch](https://suprsonic.ai/switch) lists what differs. Suprsonic is not affiliated with or endorsed by SerpAPI, Firecrawl, Hunter.io, ZeroBounce, People Data Labs or BuiltWith; their names are trademarks of their owners, used here only to say which requests Suprsonic accepts.

- **SerpAPI** (`https://suprsonic.ai/v1/serpapi`): `$3` per 1,000 Google Web/News/Scholar/Shopping searches, `$6` per 1,000 Google Maps searches, `$3` per 1,000 Google Maps Reviews pages
- **Tavily** (`https://suprsonic.ai/v1/tavily`): `POST /search` and `POST /extract`
- **Exa** (`https://suprsonic.ai/v1/exa`): `POST /search` and `POST /contents`
- **Apify** (`https://suprsonic.ai/v1/apify`): `POST /v2/acts/{actor_id}/run-sync-get-dataset-items`
- **Firecrawl** (`https://suprsonic.ai/v1/firecrawl`): `POST /v1/scrape` & `POST /v2/scrape` at `$1` fast, `$5` JS-rendered, `$25` anti-bot stealth per 1,000
- **Hunter.io** (`https://suprsonic.ai/v1/hunter`): `GET /v2/email-verifier` (`$6` per 1,000) and `GET /v2/email-finder` (`$40` per 1,000 found work emails; misses free)
- **Email validation API** (`https://suprsonic.ai/v1/email-validation`): `GET /v2/validate` requests at `$6` per 1,000
- **People Data Labs** (`https://suprsonic.ai/v1/pdl`): `GET /v5/company/enrich` at `$10` per 1,000
- **BuiltWith** (`https://suprsonic.ai/v1/builtwith`): `GET /v21/api.json` at `$2` per 1,000

Prepaid dollar balances start at `$25` with no subscription and are valid for 12 months ([suprsonic.ai/switch](https://suprsonic.ai/switch)).

## All Capabilities

search (web, Google Maps, Maps reviews, Scholar, Shopping, News), scrape, profiles, emails, phones, images, tts, stt, sound-generate, sms, documents, companies, email-verify, phone-verify, transcribe, invoice-parse, subtitle, file-convert, bg-remove, screenshot, code-execute, site-intel, research, video-info, video-download, domains

Full API reference with all parameters and example responses: [suprsonic.ai/apis](https://suprsonic.ai/apis)

Get your API key at [suprsonic.ai](https://suprsonic.ai).
