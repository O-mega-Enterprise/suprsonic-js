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

export const SDK_VERSION = "0.3.6";

export interface SuprsonicErrorPayload {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  is_retriable?: boolean;
  retry_after_seconds?: number | null;
  error_category?: string;
  alternative_action?: string | null;
}

export interface SuprsonicAccountInfo {
  email?: string;
  plan?: string;
  credits: number;
  balance_usd: number;
  [key: string]: unknown;
}

export interface SuprsonicRequestOptions {
  idempotencyKey?: string;
  raiseOnError?: boolean;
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
  public readonly errorCategory?: string;
  public readonly isRetriable: boolean;
  public readonly retryAfterSeconds: number | null;
  public readonly alternativeAction: string | null;

  constructor(payload: SuprsonicErrorPayload, fallbackStatus = 500) {
    const baseMsg = payload.detail || payload.title || "Suprsonic API request failed";
    const fullMsg = payload.alternative_action && !baseMsg.includes(payload.alternative_action)
      ? `${baseMsg} ${payload.alternative_action}`
      : baseMsg;
    super(fullMsg);
    this.name = "SuprsonicError";
    this.status = payload.status ?? fallbackStatus;
    this.detail = baseMsg;
    this.errorCategory = payload.error_category;
    this.isRetriable = Boolean(payload.is_retriable);
    this.retryAfterSeconds = payload.retry_after_seconds ?? null;
    this.alternativeAction = payload.alternative_action ?? null;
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
// excluding the four that are redefined as CapabilityNamespace objects below.
export interface Suprsonic extends Omit<GeneratedMethods, "emails" | "profiles" | "companies" | "documents"> {}

export class Suprsonic {
  private apiKey: string;
  private baseUrl: string;

  public emails: CapabilityNamespace;
  public profiles: CapabilityNamespace;
  public companies: CapabilityNamespace;
  public documents: CapabilityNamespace;

  // Generated convenience methods are bound in the constructor
  [key: string]: any;

  constructor(apiKey?: string, baseUrl = "https://suprsonic.ai") {
    const resolved = (apiKey ?? (typeof process !== "undefined" ? process.env?.SUPRSONIC_API_KEY : undefined) ?? "").trim();
    if (!resolved) {
      throw new Error(
        "Suprsonic API key is required. Pass apiKey or set SUPRSONIC_API_KEY. Get a key with 25 free credits at https://suprsonic.ai/get-api-key",
      );
    }
    this.apiKey = resolved;
    this.baseUrl = baseUrl.replace(/\/$/, "");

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

  /** Verify the API key and fetch live credits and prepaid USD balance (GET /v1/account, 0 credits). */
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
    return (await resp.json()) as SuprsonicAccountInfo;
  }

  /** Send a plain-English request to POST /v1/agent so Suprsonic routes the capability automatically. */
  async ask(request: string, options: SuprsonicRequestOptions = {}): Promise<SuprsonicResult> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": `suprsonic-js/${SDK_VERSION}`,
    };
    if (options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey;
    }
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
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": `suprsonic-js/${SDK_VERSION}`,
    };
    if (options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey;
    }
    const resp = await fetch(`${this.baseUrl}/v1/agent`, {
      method: "POST",
      headers,
      body: JSON.stringify({ capability, params }),
    });
    return this.parseAgentResponse(resp, options.raiseOnError);
  }
}
