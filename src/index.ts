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

export const SDK_VERSION = "0.3.5";

export interface SuprsonicErrorPayload {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  is_retriable?: boolean;
  retry_after_seconds?: number | null;
  error_category?: string;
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

  constructor(payload: SuprsonicErrorPayload, fallbackStatus = 500) {
    super(payload.detail || payload.title || "Suprsonic API request failed");
    this.name = "SuprsonicError";
    this.status = payload.status ?? fallbackStatus;
    this.detail = payload.detail || payload.title || "Suprsonic API request failed";
    this.errorCategory = payload.error_category;
    this.isRetriable = Boolean(payload.is_retriable);
    this.retryAfterSeconds = payload.retry_after_seconds ?? null;
  }
}

/**
 * 1-line base-URL drop-in compatibility endpoints for existing vendor SDKs and REST clients.
 * Docs & interactive JSON tester: https://suprsonic.ai/switch
 */
export const SUPRSONIC_DROP_IN_URLS = {
  serpapi: "https://suprsonic.ai/v1/serpapi",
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

  constructor(apiKey: string, baseUrl = "https://suprsonic.ai") {
    this.apiKey = apiKey;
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

  /** Call any capability via the Agent API. */
  async run(capability: string, params: Record<string, unknown> = {}): Promise<SuprsonicResult> {
    const resp = await fetch(`${this.baseUrl}/v1/agent`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": `suprsonic-js/${SDK_VERSION}`,
      },
      body: JSON.stringify({ capability, params }),
    });

    const body = await resp.json() as any;

    // Handle non-envelope responses (401, 429, etc. return {"detail": ...})
    if (body.detail && body.success === undefined) {
      const detail = typeof body.detail === "object" ? body.detail : { title: String(body.detail), status: resp.status };
      return { success: false, data: null, error: detail, metadata: null, credits_used: 0 };
    }

    return {
      success: body.success ?? false,
      data: body.data ?? null,
      error: body.error ?? null,
      metadata: body.metadata ?? null,
      credits_used: body.credits_used ?? 0,
    };
  }
}
