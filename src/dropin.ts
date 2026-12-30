/**
 * Drop-in SerpAPI, Tavily, and Firecrawl TypeScript/JavaScript clients backed by Suprsonic.
 *
 * All three clients reuse Suprsonic's API key resolution (explicit key, SUPRSONIC_API_KEY,
 * vendor-specific fallback env var, or `~/.config/suprsonic/key` from `npx suprsonic login`)
 * and surface Suprsonic's live 1-click signed Stripe checkout URL on HTTP 402 responses.
 * Failed calls always cost 0 credits.
 */

import { SDK_VERSION, SuprsonicError } from "./index.js";
import { savedKey } from "./login.js";

const DEFAULT_BASE_URL = "https://suprsonic.ai";
const KEY_PAGE = "https://suprsonic.ai/get-api-key?utm_source=typescript-sdk&utm_medium=dropin";
const STARTER_PACK_URL =
  "https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=typescript-sdk&utm_campaign=out_of_credits";
const SIGNED_CHECKOUT_RE = /https:\/\/suprsonic\.ai\/api\/subscription\/(?:pack|plan)-pay\/[A-Za-z0-9._-]+/;

function extractCheckoutUrl(
  refusal: Record<string, unknown>,
  detail: string,
  resp: Response,
): string | null {
  const candidates = [
    typeof refusal.payment_url === "string" ? refusal.payment_url : null,
    resp.headers.get("X-Suprsonic-Topup-Url"),
  ];
  for (const candidate of candidates) {
    if (candidate && candidate.trim()) return candidate.trim();
  }
  const match = detail.match(SIGNED_CHECKOUT_RE);
  if (match?.[0]) return match[0].replace(/[.,;:]+$/, "");
  return null;
}

function resolveDropInKey(explicitKey?: string, envFallbacks: readonly string[] = []): string {
  if (explicitKey && explicitKey.trim()) return explicitKey.trim();
  if (typeof process !== "undefined" && process.env) {
    for (const envVar of ["SUPRSONIC_API_KEY", ...envFallbacks]) {
      const val = (process.env[envVar] ?? "").trim();
      if (val) return val;
    }
  }
  const saved = savedKey().trim();
  if (saved) return saved;
  throw new SuprsonicError(
    {
      status: 401,
      title: "Missing Suprsonic API key",
      detail: `Set SUPRSONIC_API_KEY, run \`npx suprsonic login\`, or get 25 free credits at ${KEY_PAGE}`,
    },
    401,
  );
}

async function requestDropInJson(opts: {
  method: "GET" | "POST";
  url: string;
  apiKey: string;
  params?: Record<string, unknown>;
  body?: Record<string, unknown>;
  clientTag: string;
}): Promise<Record<string, unknown>> {
  let targetUrl = opts.url;
  if (opts.params) {
    const search = new URLSearchParams();
    for (const [key, val] of Object.entries(opts.params)) {
      if (val === undefined || val === null || val === "") continue;
      search.set(key, String(val));
    }
    const qs = search.toString();
    if (qs) targetUrl = `${targetUrl}?${qs}`;
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.apiKey}`,
    Accept: "application/json",
    "User-Agent": `suprsonic-js-${opts.clientTag}/${SDK_VERSION}`,
  };
  let bodyText: string | undefined;
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    bodyText = JSON.stringify(opts.body);
  }

  const resp = await fetch(targetUrl, {
    method: opts.method,
    headers,
    body: bodyText,
  });

  const rawText = await resp.text().catch(() => "");
  let payload: unknown = {};
  if (rawText.trim()) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = { raw: rawText.slice(0, 500) };
    }
  }

  if (resp.ok) {
    return payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : { data: payload };
  }

  const obj: Record<string, unknown> =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : { detail: String(payload) };

  const parts = [obj.error, obj.detail, obj.message];
  const refusal = (parts.find((p) => p && typeof p === "object" && !Array.isArray(p)) ??
    {}) as Record<string, unknown>;
  const plain = parts.find((p) => typeof p === "string" && p.trim()) as string | undefined;
  const nestedErr = typeof refusal.error === "string" ? refusal.error : undefined;

  let detail = String(
    refusal.message ??
      refusal.detail ??
      nestedErr ??
      refusal.title ??
      plain ??
      `HTTP ${resp.status}`,
  );

  let checkoutUrl: string | null = null;
  if (resp.status === 402) {
    checkoutUrl = extractCheckoutUrl(refusal, detail, resp) ?? STARTER_PACK_URL;
    if (!detail.includes(checkoutUrl)) {
      detail = `${detail} Add 500 prepaid credits ($9, valid 12 months): ${checkoutUrl}`;
    }
  }

  throw new SuprsonicError(
    {
      status: resp.status,
      title: String(refusal.title ?? `HTTP ${resp.status}`),
      detail,
      code: typeof refusal.code === "string" ? refusal.code : undefined,
      error_category: typeof refusal.error_category === "string" ? refusal.error_category : undefined,
      is_retriable: resp.status >= 500 || resp.status === 429,
      payment_url: checkoutUrl,
      alternative_action: checkoutUrl,
    },
    resp.status,
  );
}

export interface DropInClientOptions {
  apiKey?: string;
  apiUrl?: string;
}

export interface SerpApiParams extends Record<string, unknown> {
  q?: string;
  engine?: string;
  api_key?: string;
  location?: string;
  hl?: string;
  gl?: string;
  num?: number;
}

/** Drop-in replacement for SerpAPI GoogleSearch backed by Suprsonic (`/v1/serpapi/search.json`). */
export class GoogleSearch {
  private readonly apiKey: string;
  private readonly apiUrl: string;
  private readonly params: Record<string, unknown>;

  constructor(params: SerpApiParams, options: { apiUrl?: string } = {}) {
    const copy: Record<string, unknown> = { ...(params ?? {}) };
    const explicit = typeof copy.api_key === "string" ? copy.api_key : undefined;
    delete copy.api_key;
    this.params = copy;
    this.apiKey = resolveDropInKey(explicit, ["SERPAPI_API_KEY"]);
    this.apiUrl = (options.apiUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async getJson(): Promise<Record<string, unknown>> {
    const queryParams: Record<string, unknown> = { engine: "google", ...this.params };
    return requestDropInJson({
      method: "GET",
      url: `${this.apiUrl}/v1/serpapi/search.json`,
      apiKey: this.apiKey,
      params: queryParams,
      clientTag: "serpapi",
    });
  }

  getDict(): Promise<Record<string, unknown>> {
    return this.getJson();
  }
}

export interface TavilySearchOptions extends Record<string, unknown> {
  max_results?: number;
  topic?: string;
  include_domains?: string[];
  exclude_domains?: string[];
  days?: number;
  time_range?: string;
  include_answer?: boolean;
}

/** Drop-in replacement for TavilyClient backed by Suprsonic (`/v1/tavily/*`). */
export class TavilyClient {
  private readonly apiKey: string;
  private readonly apiUrl: string;

  constructor(apiKeyOrOptions?: string | DropInClientOptions) {
    const opts: DropInClientOptions =
      typeof apiKeyOrOptions === "string" ? { apiKey: apiKeyOrOptions } : (apiKeyOrOptions ?? {});
    this.apiKey = resolveDropInKey(opts.apiKey, ["TAVILY_API_KEY"]);
    this.apiUrl = (opts.apiUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async search(query: string, options: TavilySearchOptions = {}): Promise<Record<string, unknown>> {
    const payload: Record<string, unknown> = {
      query,
      max_results: options.max_results ?? 5,
      topic: options.topic ?? "general",
      include_answer: options.include_answer ?? false,
      ...options,
    };
    return requestDropInJson({
      method: "POST",
      url: `${this.apiUrl}/v1/tavily/search`,
      apiKey: this.apiKey,
      body: payload,
      clientTag: "tavily",
    });
  }

  async extract(urls: string | string[], extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    return requestDropInJson({
      method: "POST",
      url: `${this.apiUrl}/v1/tavily/extract`,
      apiKey: this.apiKey,
      body: { urls: Array.isArray(urls) ? urls : [urls], ...extra },
      clientTag: "tavily",
    });
  }
}

export interface FirecrawlScrapeParams extends Record<string, unknown> {
  formats?: string[];
  onlyMainContent?: boolean;
  waitFor?: number;
}

/** Drop-in replacement for FirecrawlApp backed by Suprsonic (`/v1/firecrawl/v1/scrape`). */
export class FirecrawlApp {
  private readonly apiKey: string;
  private readonly apiUrl: string;

  constructor(apiKeyOrOptions?: string | DropInClientOptions) {
    const opts: DropInClientOptions =
      typeof apiKeyOrOptions === "string" ? { apiKey: apiKeyOrOptions } : (apiKeyOrOptions ?? {});
    this.apiKey = resolveDropInKey(opts.apiKey, ["FIRECRAWL_API_KEY"]);
    this.apiUrl = (opts.apiUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async scrapeUrl(url: string, params: FirecrawlScrapeParams = {}): Promise<Record<string, unknown>> {
    return requestDropInJson({
      method: "POST",
      url: `${this.apiUrl}/v1/firecrawl/v1/scrape`,
      apiKey: this.apiKey,
      body: { url, ...params },
      clientTag: "firecrawl",
    });
  }

  scrape(url: string, params: FirecrawlScrapeParams = {}): Promise<Record<string, unknown>> {
    return this.scrapeUrl(url, params);
  }
}
