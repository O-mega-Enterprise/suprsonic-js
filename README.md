# suprsonic

TypeScript SDK for [Suprsonic](https://suprsonic.ai). One API key, dozens of capabilities for your AI agent.

## Install

```bash
npm install suprsonic
```

## Usage

```typescript
import { Suprsonic } from "suprsonic";

const client = new Suprsonic("omk_your_key");

// Search the web, Google Maps, Reviews, Scholar, Shopping, or News
const result = await client.search("latest AI funding rounds", { mode: "serp" });
console.log(result.data);

const maps = await client.search("specialty coffee in Austin", {
  mode: "serp",
  vertical: "maps",
  ll: "@30.2672,-97.7431,13z",
});
console.log(maps.data);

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

// Enrich a company by domain ($25 per 1,000)
const company = await client.companies.find({ domain: "stripe.com" });
console.log(company.data);

// Any of the 26 capabilities via .run()
const screenshot = await client.run("screenshot", { url: "https://example.com" });
```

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

const client = new Suprsonic("omk_your_key");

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
  "detail": "Your account has 0 credits remaining. Add credits at suprsonic.ai/app/billing.",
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
const toolsRes = await fetch("https://suprsonic.ai/v1/tools", {
  headers: { Authorization: "Bearer omk_your_key" },
});
const tools = await toolsRes.json();

// Pass directly to OpenAI
const completion = await openai.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Search for recent SpaceX launches" }],
  tools: tools,
});
```

### Vercel AI SDK

```typescript
import { Suprsonic } from "suprsonic";
import { tool } from "ai";
import { z } from "zod";

const client = new Suprsonic("omk_your_key");

const searchTool = tool({
  description: "Search the web for current information",
  parameters: z.object({ query: z.string() }),
  execute: async ({ query }) => {
    const result = await client.search(query);
    return result.data;
  },
});
```

## 1-Line Drop-In Replacements & Per-1,000 Prepaid Balance

Already running SerpAPI, Firecrawl, Hunter.io, ZeroBounce, People Data Labs, or BuiltWith in production? Suprsonic serves their exact request and JSON response shapes so you can switch by changing one base URL (`SUPRSONIC_DROP_IN_URLS`) and passing your Suprsonic `omk_...` key:

- **SerpAPI** (`https://suprsonic.ai/v1/serpapi`): `$3` per 1,000 Google Web/News/Scholar/Shopping searches, `$6` per 1,000 Google Maps searches, `$3` per 1,000 Google Maps Reviews pages
- **Firecrawl** (`https://suprsonic.ai/v1/firecrawl`): `POST /v1/scrape` & `POST /v2/scrape` at `$1` fast, `$5` JS-rendered, `$25` anti-bot stealth per 1,000
- **Hunter.io** (`https://suprsonic.ai/v1/hunter`): `GET /v2/email-verifier` (`$6` per 1,000) and `GET /v2/email-finder` (`$40` per 1,000 found work emails; misses free)
- **ZeroBounce** (`https://suprsonic.ai/v1/zerobounce`): `GET /v2/validate` at `$6` per 1,000
- **People Data Labs** (`https://suprsonic.ai/v1/pdl`): `GET /v5/company/enrich` at `$25` per 1,000
- **BuiltWith** (`https://suprsonic.ai/v1/builtwith`): `GET /v21/api.json` at `$7` per 1,000

Prepaid dollar balances start at `$25` with no subscription and never expire ([suprsonic.ai/switch](https://suprsonic.ai/switch)).

## All Capabilities

search (web, Google Maps, Maps reviews, Scholar, Shopping, News), scrape, profiles, emails, phones, images, tts, stt, sound-generate, sms, documents, companies, email-verify, phone-verify, transcribe, invoice-parse, subtitle, file-convert, bg-remove, screenshot, code-execute, site-intel, research, video-info, video-download, domains

Full API reference with all parameters and example responses: [suprsonic.ai/apis](https://suprsonic.ai/apis)

Get your API key at [suprsonic.ai](https://suprsonic.ai).
