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
import { SDK_VERSION } from "./version.js";
import { keyFilePath, saveKey, savedKey, signIn, SignInError, type SignInOptions } from "./login.js";
import { FirecrawlApp, GoogleSearch, TavilyClient, type DropInClientOptions, type FirecrawlScrapeParams, type SerpApiParams, type TavilySearchOptions } from "./dropin.js";
export { keyFilePath, saveKey, savedKey, signIn, SignInError, GoogleSearch, TavilyClient, FirecrawlApp, type SignInOptions, type DropInClientOptions, type SerpApiParams, type TavilySearchOptions, type FirecrawlScrapeParams, };
export { SDK_VERSION };
export declare const MAX_CREDITS_HEADER = "X-Suprsonic-Max-Credits";
export declare const MAX_COST_USD_HEADER = "X-Suprsonic-Max-Cost-Usd";
export interface SuprsonicClientOptions {
    /** Maximum credits allowed per request (sent as X-Suprsonic-Max-Credits). */
    maxCredits?: number;
    /** Maximum prepaid USD allowed per request (sent as X-Suprsonic-Max-Cost-Usd). */
    maxCostUsd?: number;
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
    readonly code?: string;
    readonly errorCategory?: string;
    readonly isRetriable: boolean;
    readonly retryAfterSeconds: number | null;
    readonly alternativeAction: string | null;
    readonly paymentUrl: string | null;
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
export interface Suprsonic extends Omit<GeneratedMethods, "emails" | "profiles" | "companies" | "documents" | "videoDownload" | "videoWatch"> {
}
export declare class Suprsonic {
    private apiKey;
    private baseUrl;
    private maxCredits?;
    private maxCostUsd?;
    emails: CapabilityNamespace;
    profiles: CapabilityNamespace;
    companies: CapabilityNamespace;
    documents: CapabilityNamespace;
    [key: string]: any;
    constructor(apiKey?: string, baseUrl?: string, options?: SuprsonicClientOptions);
    private namespace;
    private parseAgentResponse;
    /** Verify the API key and fetch live credits, billing proof, and prepaid USD balance (GET /v1/account, 0 credits). */
    account(): Promise<SuprsonicAccountInfo>;
    /** Fetch 1-click signed Stripe Checkout URLs for prepaid credit packs, volume balances, and eligible trials (GET /v1/account/topup, 0 credits). */
    topup(options?: {
        pack?: string;
        source?: string;
    }): Promise<Record<string, unknown>>;
    /** Read itemized calls, non-gateway debits, refunds, and live balance for programmatic audit (GET /v1/usage, 0 credits). */
    usage(query?: SuprsonicUsageQuery): Promise<Record<string, unknown>>;
    /** Reconcile a recurring job's locally delivered items against authoritative server charges (POST /v1/usage/reconcile, 0 credits). */
    reconcile(payload: Record<string, unknown>): Promise<Record<string, unknown>>;
    private buildHeaders;
    /**
     * Validate a named capability request and check its price and spending limits without executing it (0 credits).
     * Catches misspelled fields, invalid destinations, and spending limit refusals before calling run().
     * Read data.funding.status ("covered", "short", "budget_limit", "needs_details") before running.
     */
    validate(capability: string, params?: Record<string, unknown>, options?: Omit<SuprsonicRequestOptions, "idempotencyKey">): Promise<SuprsonicResult>;
    /** Send a plain-English request to POST /v1/agent so Suprsonic routes the capability automatically. */
    ask(request: string, options?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
    /** Call any capability via the Agent API. */
    run(capability: string, params?: Record<string, unknown>, options?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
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
    videoDownload(urlOrOpts: string | {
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
    }, extraOpts?: {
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
    }, requestOptions?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
    /**
     * Watch a public video, or a file of your own, from its link (POST /v1/video/watch): pictures with their times and a
     * transcript. A `question` about it is answered in `data.answer`, with the times it rests on in `data.moments`.
     * Choose moments with `frame_times`. Set `included_only: true` to avoid a new charge. The previous answer's
     * `data.follow_up` gives the covered times, remaining count and deadline.
     * A long video answers `status: "processing"` first, at 0 credits: `wait: true` asks again until it is watched or
     * `maxWaitMs` have gone, 5 minutes unless you say otherwise.
     */
    videoWatch(url: string, opts?: {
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
    }, requestOptions?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
    /** Search Google Maps places (20 places/page with address, phone, website, rating, place_id). */
    googleMaps(query: string, opts?: {
        country?: string;
        language?: string;
        page?: number;
        ll?: string;
    }, requestOptions?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
    /** Fetch paginated Google Maps reviews by place_id, data_id, or cid. */
    googleMapsReviews(query: string, opts?: {
        country?: string;
        language?: string;
        sort_by?: string;
        page_token?: string;
    }, requestOptions?: SuprsonicRequestOptions): Promise<SuprsonicResult>;
}
