/**
 * Suprsonic TypeScript SDK.
 *
 * Usage:
 *   import { Suprsonic } from "suprsonic";
 *
 *   const client = new Suprsonic("omk_your_key_here");
 *
 *   const result = await client.search("latest AI funding");
 *   const result = await client.emails.find({ first_name: "Yuma", last_name: "Heymans", domain: "o-mega.ai" });
 *   const result = await client.run("scrape", { url: "https://example.com", mode: "thorough" });
 *
 * All convenience methods (search, scrape, executeCode, screenshot, etc.)
 * are auto-generated from unified-apis.json. Use client.run() for any capability.
 */

import { bindGeneratedMethods, type GeneratedMethods } from "./generated.js";
import { SDK_VERSION } from "./version.js";
import { keyFilePath, saveKey, savedKey, signIn, SignInError, type SignInOptions } from "./login.js";
import {
  FirecrawlApp,
  GoogleSearch,
  TavilyClient,
  type DropInClientOptions,
  type FirecrawlScrapeParams,
  type SerpApiParams,
  type TavilySearchOptions,
} from "./dropin.js";

export {
  keyFilePath,
  saveKey,
  savedKey,
  signIn,
  SignInError,
  GoogleSearch,
  TavilyClient,
  FirecrawlApp,
  type SignInOptions,
  type DropInClientOptions,
  type SerpApiParams,
  type TavilySearchOptions,
  type FirecrawlScrapeParams,
};

export { SDK_VERSION };

const STARTER_PACK_402_URL =
  "https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=typescript-sdk&utm_medium=402";

export const MAX_CREDITS_HEADER = "X-Suprsonic-Max-Credits";
export const MAX_COST_USD_HEADER = "X-Suprsonic-Max-Cost-Usd";

export interface SuprsonicClientOptions {
  /** Maximum credits allowed per request (sent as X-Suprsonic-Max-Credits). */
  maxCredits?: number;
  /** Maximum prepaid USD allowed per request (sent as X-Suprsonic-Max-Cost-Usd). */
  maxCostUsd?: number;
}

function validateBudgetLimits(maxCredits?: number, maxCostUsd?: number): void {
  if (maxCredits !== undefined && (!Number.isInteger(maxCredits) || maxCredits < 0)) {
    throw new RangeError("maxCredits must be a non-negative integer");
  }
  if (maxCostUsd !== undefined && (typeof maxCostUsd !== "number" || !Number.isFinite(maxCostUsd) || maxCostUsd < 0)) {
    throw new RangeError("maxCostUsd must be a non-negative finite number");
  }
}

export interface SuprsonicErrorPayload {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  /** Why, as one stable word for a program to branch on, where the endpoint has one (a video download). */
  code?: string;
  is_retriable?: boolean;
  retry_after_seconds?: number | null;
  error_category?: string;
  alternative_action?: string | null;
  payment_url?: string | null;
  offers?: unknown[] | null;
}

export interface SuprsonicAccountInfo {
  email?: string;
  plan?: string;
  credits: number;
  balance_usd: number;
  welcome_credits?: {
    status: "confirm_email" | "held" | string;
    credits: number;
    email?: string | null;
    action_url?: string;
  };
  billing_proof?: {
    window_days: number;
    calls_succeeded: number;
    calls_failed: number;
    credits_charged: number;
    failed_credits_charged: number;
    distinct_capabilities: number;
    reconcile_url?: string;
  };
  topup_url?: string;
  topup_offer?: {
    kind: string;
    id: string;
    price_usd: number;
    credits: number;
    recurring: boolean;
    url: string;
  };
  key_budget?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface SuprsonicUsageQuery {
  days?: number;
  since?: string;
  until?: string;
  endpoint?: string;
  idempotency_key?: string;
  request_id?: string;
  job_id?: string;
  limit?: number;
  offset?: number;
}

export interface SuprsonicRequestOptions {
  idempotencyKey?: string;
  raiseOnError?: boolean;
  /** Override maximum credits allowed for this request. */
  maxCredits?: number;
  /** Override maximum prepaid USD allowed for this request. */
  maxCostUsd?: number;
}

export interface SuprsonicResult {
  success: boolean;
  data: Record<string, unknown> | null;
  error: SuprsonicErrorPayload | null;
  metadata: { provider_used?: string; providers_tried?: string[]; response_time_ms?: number; request_id?: string } | null;
  credits_used: number;
}

export class SuprsonicError extends Error {
  public readonly status: number;
  public readonly detail: string;
  public readonly code?: string;
  public readonly errorCategory?: string;
  public readonly isRetriable: boolean;
  public readonly retryAfterSeconds: number | null;
  public readonly alternativeAction: string | null;
  public readonly paymentUrl: string | null;

  constructor(payload: SuprsonicErrorPayload, fallbackStatus = 500) {
    const status = payload.status ?? fallbackStatus;
    const baseMsg = payload.detail || payload.title || "Suprsonic API request failed";
    let fullMsg = payload.alternative_action && !baseMsg.includes(payload.alternative_action)
      ? `${baseMsg} ${payload.alternative_action}`
      : baseMsg;
    const payUrl = payload.payment_url ?? (status === 402 ? STARTER_PACK_402_URL : null);
    if (status === 402 && payUrl && !fullMsg.includes(payUrl) && !fullMsg.includes("suprsonic.ai")) {
      fullMsg = `${fullMsg} Add 500 prepaid credits ($9 once): ${payUrl}`;
    }
    super(fullMsg);
    this.name = "SuprsonicError";
    this.status = status;
    this.detail = baseMsg;
    this.code = payload.code;
    this.errorCategory = payload.error_category;
    this.isRetriable = Boolean(payload.is_retriable);
    this.retryAfterSeconds = payload.retry_after_seconds ?? null;
    this.alternativeAction = payload.alternative_action ?? null;
    this.paymentUrl = payUrl;
  }
}

/**
 * 1-line base-URL drop-in compatibility endpoints for existing vendor SDKs and REST clients.
 * Docs & interactive JSON tester: https://suprsonic.ai/switch
 */
export const SUPRSONIC_DROP_IN_URLS = {
  serpapi: "https://suprsonic.ai/v1/serpapi",
  tavily: "https://suprsonic.ai/v1/tavily",
  exa: "https://suprsonic.ai/v1/exa",
  apify: "https://suprsonic.ai/v1/apify",
  firecrawl: "https://suprsonic.ai/v1/firecrawl",
  hunter: "https://suprsonic.ai/v1/hunter",
  emailValidation: "https://suprsonic.ai/v1/email-validation",
  peopleDataLabs: "https://suprsonic.ai/v1/pdl",
  builtwith: "https://suprsonic.ai/v1/builtwith",
} as const;

interface CapabilityNamespace {
  find(params: Record<string, unknown>): Promise<SuprsonicResult>;
}

// Declaration merging: adds generated method types (search, scrape, etc.) for autocomplete,
// excluding the four that are redefined as CapabilityNamespace objects below, and videoDownload and videoWatch
// (overridden below with optional wait/polling support).
export interface Suprsonic extends Omit<GeneratedMethods, "emails" | "profiles" | "companies" | "documents" | "videoDownload" | "videoWatch"> {}

export class Suprsonic {
  private apiKey: string;
  private baseUrl: string;
  private maxCredits?: number;
  private maxCostUsd?: number;

  public emails: CapabilityNamespace;
  public profiles: CapabilityNamespace;
  public companies: CapabilityNamespace;
  public documents: CapabilityNamespace;

  // Generated convenience methods are bound in the constructor
  [key: string]: any;

  constructor(apiKey?: string, baseUrl = "https://suprsonic.ai", options: SuprsonicClientOptions = {}) {
    validateBudgetLimits(options.maxCredits, options.maxCostUsd);
    const resolved = (
      apiKey ??
      (typeof process !== "undefined" ? process.env?.SUPRSONIC_API_KEY : undefined) ??
      savedKey()
    ).trim();
    if (!resolved) {
      throw new Error(
        "Suprsonic API key is required. Run `npx suprsonic login` in a terminal (opens a browser link and saves the key to ~/.config/suprsonic/key), pass apiKey, or set SUPRSONIC_API_KEY. 25 free credits, no card: https://suprsonic.ai/get-api-key?utm_source=typescript-sdk&utm_medium=error",
      );
    }
    this.apiKey = resolved;
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.maxCredits = options.maxCredits;
    this.maxCostUsd = options.maxCostUsd;

    this.emails = this.namespace("emails");
    this.profiles = this.namespace("profiles");
    this.companies = this.namespace("companies");
    this.documents = this.namespace("documents");

    // Bind all auto-generated convenience methods (search, scrape, screenshot, etc.)
    const generated = bindGeneratedMethods(this);
    for (const [name, fn] of Object.entries(generated)) {
      if (!(name in this)) {
        (this as any)[name] = fn;
      }
    }
  }

  private namespace(capability: string): CapabilityNamespace {
    return { find: (params) => this.run(capability, params) };
  }

  private async parseAgentResponse(resp: Response, raiseOnError = false): Promise<SuprsonicResult> {
    const rawText = await resp.text().catch(() => "");
    let body: any;
    try {
      body = rawText ? JSON.parse(rawText) : {};
    } catch {
      const payload: SuprsonicErrorPayload = {
        title: `HTTP ${resp.status}`,
        status: resp.status,
        detail: rawText.trim().slice(0, 300) || `Non-JSON response from Suprsonic (HTTP ${resp.status})`,
        is_retriable: resp.status >= 500 || resp.status === 429,
        error_category: resp.status >= 500 ? "transient" : "permanent",
      };
      if (raiseOnError) throw new SuprsonicError(payload, resp.status);
      return { success: false, data: null, error: payload, metadata: null, credits_used: 0 };
    }

    // Handle non-envelope responses (401, 402, 429, etc. return {"detail": ...})
    if (body && body.detail && body.success === undefined) {
      const detail: SuprsonicErrorPayload =
        typeof body.detail === "object"
          ? { status: resp.status, ...body.detail }
          : { title: String(body.detail), detail: String(body.detail), status: resp.status };
      if (raiseOnError) throw new SuprsonicError(detail, resp.status);
      return { success: false, data: null, error: detail, metadata: null, credits_used: 0 };
    }

    const result: SuprsonicResult = {
      success: Boolean(body?.success ?? false),
      data: body?.data ?? null,
      error: body?.error ?? null,
      metadata: body?.metadata ?? null,
      credits_used: body?.credits_used ?? 0,
    };
    if (!result.success && raiseOnError) {
      throw new SuprsonicError(result.error ?? { title: `HTTP ${resp.status}`, status: resp.status }, resp.status);
    }
    return result;
  }

  /** Verify the API key and fetch live credits, billing proof, and prepaid USD balance (GET /v1/account, 0 credits). */
  async account(): Promise<SuprsonicAccountInfo> {
    const resp = await fetch(`${this.baseUrl}/v1/account`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "User-Agent": `suprsonic-js/${SDK_VERSION}`,
      },
    });
    if (!resp.ok) {
      await this.parseAgentResponse(resp, true);
    }
    const body = (await resp.json()) as Record<string, unknown>;
    const unwrapped =
      body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
        ? (body.data as SuprsonicAccountInfo)
        : (body as SuprsonicAccountInfo);
    return unwrapped;
  }

  /** Fetch 1-click signed Stripe Checkout URLs for prepaid credit packs, volume balances, and eligible trials (GET /v1/account/topup, 0 credits). */
  async topup(options: { pack?: string; source?: string } = {}): Promise<Record<string, unknown>> {
    const params = new URLSearchParams();
    if (options.pack) params.set("pack", options.pack);
    if (options.source) params.set("source", options.source);
    const qs = params.toString();
    const resp = await fetch(`${this.baseUrl}/v1/account/topup${qs ? `?${qs}` : ""}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "User-Agent": `suprsonic-js/${SDK_VERSION}`,
      },
    });
    if (!resp.ok) {
      await this.parseAgentResponse(resp, true);
    }
    const body = (await resp.json()) as Record<string, unknown>;
    return body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
      ? (body.data as Record<string, unknown>)
      : body;
  }

  /** Read itemized calls, non-gateway debits, refunds, and live balance for programmatic audit (GET /v1/usage, 0 credits). */
  async usage(query: SuprsonicUsageQuery = {}): Promise<Record<string, unknown>> {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        params.set(k, String(v));
      }
    }
    const qs = params.toString();
    const resp = await fetch(`${this.baseUrl}/v1/usage${qs ? `?${qs}` : ""}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "User-Agent": `suprsonic-js/${SDK_VERSION}`,
      },
    });
    if (!resp.ok) {
      await this.parseAgentResponse(resp, true);
    }
    const body = (await resp.json()) as Record<string, unknown>;
    return body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
      ? (body.data as Record<string, unknown>)
      : body;
  }

  /** Reconcile a recurring job's locally delivered items against authoritative server charges (POST /v1/usage/reconcile, 0 credits). */
  async reconcile(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const resp = await fetch(`${this.baseUrl}/v1/usage/reconcile`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": `suprsonic-js/${SDK_VERSION}`,
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      await this.parseAgentResponse(resp, true);
    }
    const body = (await resp.json()) as Record<string, unknown>;
    return body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
      ? (body.data as Record<string, unknown>)
      : body;
  }

  private buildHeaders(options: SuprsonicRequestOptions = {}, includeIdempotency = true): Record<string, string> {
    const maxCredits = options.maxCredits !== undefined ? options.maxCredits : this.maxCredits;
    const maxCostUsd = options.maxCostUsd !== undefined ? options.maxCostUsd : this.maxCostUsd;
    validateBudgetLimits(maxCredits, maxCostUsd);
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": `suprsonic-js/${SDK_VERSION}`,
    };
    if (maxCredits !== undefined) {
      headers[MAX_CREDITS_HEADER] = String(maxCredits);
    }
    if (maxCostUsd !== undefined) {
      headers[MAX_COST_USD_HEADER] = String(maxCostUsd);
    }
    if (includeIdempotency && options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey;
    }
    return headers;
  }

  /**
   * Validate a named capability request and check its price and spending limits without executing it (0 credits).
   * Catches misspelled fields, invalid destinations, and spending limit refusals before calling run().
   * Read data.funding.status ("covered", "short", "budget_limit", "needs_details") before running.
   */
  async validate(
    capability: string,
    params: Record<string, unknown> = {},
    options: Omit<SuprsonicRequestOptions, "idempotencyKey"> = {},
  ): Promise<SuprsonicResult> {
    const headers = this.buildHeaders(options, false);
    const resp = await fetch(`${this.baseUrl}/v1/agent/validate`, {
      method: "POST",
      headers,
      body: JSON.stringify({ capability, params }),
    });
    return this.parseAgentResponse(resp, options.raiseOnError);
  }

  /** Send a plain-English request to POST /v1/agent so Suprsonic routes the capability automatically. */
  async ask(request: string, options: SuprsonicRequestOptions = {}): Promise<SuprsonicResult> {
    const headers = this.buildHeaders(options, true);
    const resp = await fetch(`${this.baseUrl}/v1/agent`, {
      method: "POST",
      headers,
      body: JSON.stringify({ request }),
    });
    return this.parseAgentResponse(resp, options.raiseOnError);
  }

  /** Call any capability via the Agent API. */
  async run(
    capability: string,
    params: Record<string, unknown> = {},
    options: SuprsonicRequestOptions = {},
  ): Promise<SuprsonicResult> {
    const headers = this.buildHeaders(options, true);
    const resp = await fetch(`${this.baseUrl}/v1/agent`, {
      method: "POST",
      headers,
      body: JSON.stringify({ capability, params }),
    });
    return this.parseAgentResponse(resp, options.raiseOnError);
  }

  /**
   * Download a public video or extract MP3/M4A audio (POST /v1/video/download).
   * For whole files, `background: true` returns the current status without waiting for the download.
   * Include it again with `job_id` for another short request. Set `wait: true` to poll
   * `job_id` automatically (at 0 credits while processing) when long videos return `status: "processing"`.
   * It stops after `maxWaitMs`, 2 minutes unless you say otherwise. A video of hours can take 15: give it more, or ask
   * again later with the `job_id` it returned.
   *
   * With `start_seconds` and `end_seconds` the file is that part of the video alone (up to 180 seconds). More parts of
   * the same video, quality and format within a day are not charged again.
   *
   * With `webhook_url` the call returns at once, and the file's link, or why there is none, is sent to that https
   * address when the download ends. There is nothing to wait for, so `wait` is ignored.
   *
   * With `upload_url`, an address your storage signed for one PUT (S3, R2, Google Cloud Storage, Azure), the file goes
   * straight there. `wait: true` then waits until it has arrived: `data.upload.state` is "delivered", or "gave_up" with
   * the storage's `last_answer`. `upload_headers` are sent with that PUT.
   */
  async videoDownload(
    urlOrOpts: string | {
      url?: string;
      job_id?: string;
      quality?: "360" | "480" | "720" | "1080" | "best";
      format?: "mp4" | "mp3" | "m4a";
      start_seconds?: number;
      end_seconds?: number;
      webhook_url?: string;
      upload_url?: string;
      upload_headers?: Record<string, string>;
      background?: boolean;
      wait?: boolean;
      pollIntervalMs?: number;
      maxWaitMs?: number;
    },
    extraOpts: {
      quality?: "360" | "480" | "720" | "1080" | "best";
      format?: "mp4" | "mp3" | "m4a";
      start_seconds?: number;
      end_seconds?: number;
      webhook_url?: string;
      upload_url?: string;
      upload_headers?: Record<string, string>;
      background?: boolean;
      wait?: boolean;
      pollIntervalMs?: number;
      maxWaitMs?: number;
    } = {},
    requestOptions: SuprsonicRequestOptions = {},
  ): Promise<SuprsonicResult> {
    const merged = typeof urlOrOpts === "string" ? { url: urlOrOpts, ...extraOpts } : { ...urlOrOpts };
    const { wait = false, pollIntervalMs, maxWaitMs = 120_000, ...params } = merged;
    let result = await this.run("video-download", params, requestOptions);
    if (!wait || merged.webhook_url || !result.success || !result.data) return result;
    // The key replays the original request. A job check has a different body and needs a fresh answer.
    const { idempotencyKey: _startKey, ...checkOptions } = requestOptions;
    const deadline = Date.now() + maxWaitMs;
    const onItsWay = (data: Record<string, any>) => data.status === "processing" || data.upload?.state === "waiting";
    while (result.success && result.data && onItsWay(result.data)) {
      const jobId = typeof result.data.job_id === "string" ? result.data.job_id : null;
      if (!jobId || Date.now() >= deadline) break;
      const after = result.data.retry_after_seconds;
      const interval = pollIntervalMs ?? (typeof after === "number" && after > 0 ? after * 1000 : 3000);
      const delay = Math.max(0, Math.min(interval, deadline - Date.now()));
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      const check = merged.background ? { job_id: jobId, background: true } : { job_id: jobId };
      result = await this.run("video-download", check, checkOptions);
    }
    return result;
  }

  /**
   * Watch a public video, or a file of your own, from its link (POST /v1/video/watch): pictures with their times and a
   * transcript. A `question` about it is answered in `data.answer`, with the times it rests on in `data.moments`.
   * Choose moments with `frame_times`. Set `included_only: true` to avoid a new charge. The previous answer's
   * `data.follow_up` gives the covered times, remaining count and deadline.
   * A long video answers `status: "processing"` first, at 0 credits: `wait: true` asks again until it is watched or
   * `maxWaitMs` have gone, 5 minutes unless you say otherwise.
   */
  async videoWatch(
    url: string,
    opts: {
      question?: string;
      start_seconds?: number;
      end_seconds?: number;
      frames?: number;
      frame_times?: number[];
      included_only?: boolean;
      language?: string;
      wait?: boolean;
      maxWaitMs?: number;
      [parameter: string]: unknown;
    } = {},
    requestOptions: SuprsonicRequestOptions = {},
  ): Promise<SuprsonicResult> {
    const { wait = false, maxWaitMs = 300_000, ...rest } = opts;
    const params: Record<string, unknown> = { url, ...rest };
    let result = await this.run("video-watch", params, requestOptions);
    // The key replays the original request. Asking again needs a fresh answer.
    const { idempotencyKey: _startKey, ...againOptions } = requestOptions;
    const deadline = Date.now() + maxWaitMs;
    while (wait && result.success && result.data?.status === "processing" && Date.now() < deadline) {
      if (typeof result.data.source_job_id === "string") params.source_job_id = result.data.source_job_id;
      const after = result.data.retry_after_seconds;
      const interval = typeof after === "number" && after > 0 ? after * 1000 : 3000;
      const delay = Math.max(0, Math.min(interval, deadline - Date.now()));
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      result = await this.run("video-watch", params, againOptions);
    }
    return result;
  }

  /** Search Google Maps places (20 places/page with address, phone, website, rating, place_id). */
  async googleMaps(
    query: string,
    opts: { country?: string; language?: string; page?: number; ll?: string } = {},
    requestOptions: SuprsonicRequestOptions = {},
  ): Promise<SuprsonicResult> {
    return this.run("search", { query, mode: "serp", vertical: "maps", ...opts }, requestOptions);
  }

  /** Fetch paginated Google Maps reviews by place_id, data_id, or cid. */
  async googleMapsReviews(
    query: string,
    opts: { country?: string; language?: string; sort_by?: string; page_token?: string } = {},
    requestOptions: SuprsonicRequestOptions = {},
  ): Promise<SuprsonicResult> {
    return this.run("search", { query, mode: "serp", vertical: "reviews", ...opts }, requestOptions);
  }
}
