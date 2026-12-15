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
import { type GeneratedMethods } from "./generated.js";
export declare const SDK_VERSION = "0.3.6";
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
    metadata: {
        provider_used?: string;
        providers_tried?: string[];
        response_time_ms?: number;
        request_id?: string;
    } | null;
    credits_used: number;
}
export declare class SuprsonicError extends Error {
    readonly status: number;
    readonly detail: string;
    readonly errorCategory?: string;
    readonly isRetriable: boolean;
    readonly retryAfterSeconds: number | null;
    readonly alternativeAction: string | null;
    constructor(payload: SuprsonicErrorPayload, fallbackStatus?: number);
}
/**
 * 1-line base-URL drop-in compatibility endpoints for existing vendor SDKs and REST clients.
 * Docs & interactive JSON tester: https://suprsonic.ai/switch
 */
export declare const SUPRSONIC_DROP_IN_URLS: {
    readonly serpapi: "https://suprsonic.ai/v1/serpapi";
    readonly tavily: "https://suprsonic.ai/v1/tavily";
    readonly exa: "https://suprsonic.ai/v1/exa";
    readonly apify: "https://suprsonic.ai/v1/apify";
    readonly firecrawl: "https://suprsonic.ai/v1/firecrawl";
    readonly hunter: "https://suprsonic.ai/v1/hunter";
    readonly emailValidation: "https://suprsonic.ai/v1/email-validation";
    readonly peopleDataLabs: "https://suprsonic.ai/v1/pdl";
    readonly builtwith: "https://suprsonic.ai/v1/builtwith";
};
interface CapabilityNamespace {
    find(params: Record<string, unknown>): Promise<SuprsonicResult>;
}
export interface Suprsonic extends Omit<GeneratedMethods, "emails" | "profiles" | "companies" | "documents"> {
}
export declare class Suprsonic {
    private apiKey;
    private baseUrl;
    emails: CapabilityNamespace;
    profiles: CapabilityNamespace;
    companies: CapabilityNamespace;
    documents: CapabilityNamespace;
    [key: string]: any;
    constructor(apiKey?: string, baseUrl?: string);
    private namespace;
    private parseAgentResponse;
    /** Verify the API key and fetch live credits and prepaid USD balance (GET /v1/account, 0 credits). */
    account(): Promise<SuprsonicAccountInfo>;
    /** Send a plain-English request to POST /v1/agent so Suprsonic routes the capability automatically. */
    ask(request: string, options?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
    /** Call any capability via the Agent API. */
    run(capability: string, params?: Record<string, unknown>, options?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
}
export {};
