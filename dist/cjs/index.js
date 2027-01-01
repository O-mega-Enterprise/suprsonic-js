"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.Suprsonic = exports.SUPRSONIC_DROP_IN_URLS = exports.SuprsonicError = exports.MAX_COST_USD_HEADER = exports.MAX_CREDITS_HEADER = exports.SDK_VERSION = exports.FirecrawlApp = exports.TavilyClient = exports.GoogleSearch = exports.SignInError = exports.signIn = exports.savedKey = exports.saveKey = exports.keyFilePath = void 0;
const generated_js_1 = require("./generated.js");
const version_js_1 = require("./version.js");
Object.defineProperty(exports, "SDK_VERSION", { enumerable: true, get: function () { return version_js_1.SDK_VERSION; } });
const login_js_1 = require("./login.js");
Object.defineProperty(exports, "keyFilePath", { enumerable: true, get: function () { return login_js_1.keyFilePath; } });
Object.defineProperty(exports, "saveKey", { enumerable: true, get: function () { return login_js_1.saveKey; } });
Object.defineProperty(exports, "savedKey", { enumerable: true, get: function () { return login_js_1.savedKey; } });
Object.defineProperty(exports, "signIn", { enumerable: true, get: function () { return login_js_1.signIn; } });
Object.defineProperty(exports, "SignInError", { enumerable: true, get: function () { return login_js_1.SignInError; } });
const dropin_js_1 = require("./dropin.js");
Object.defineProperty(exports, "FirecrawlApp", { enumerable: true, get: function () { return dropin_js_1.FirecrawlApp; } });
Object.defineProperty(exports, "GoogleSearch", { enumerable: true, get: function () { return dropin_js_1.GoogleSearch; } });
Object.defineProperty(exports, "TavilyClient", { enumerable: true, get: function () { return dropin_js_1.TavilyClient; } });
const STARTER_PACK_402_URL = "https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=typescript-sdk&utm_medium=402";
exports.MAX_CREDITS_HEADER = "X-Suprsonic-Max-Credits";
exports.MAX_COST_USD_HEADER = "X-Suprsonic-Max-Cost-Usd";
function validateBudgetLimits(maxCredits, maxCostUsd) {
    if (maxCredits !== undefined && (!Number.isInteger(maxCredits) || maxCredits < 0)) {
        throw new RangeError("maxCredits must be a non-negative integer");
    }
    if (maxCostUsd !== undefined && (typeof maxCostUsd !== "number" || !Number.isFinite(maxCostUsd) || maxCostUsd < 0)) {
        throw new RangeError("maxCostUsd must be a non-negative finite number");
    }
}
class SuprsonicError extends Error {
    status;
    detail;
    code;
    errorCategory;
    isRetriable;
    retryAfterSeconds;
    alternativeAction;
    paymentUrl;
    constructor(payload, fallbackStatus = 500) {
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
exports.SuprsonicError = SuprsonicError;
/**
 * 1-line base-URL drop-in compatibility endpoints for existing vendor SDKs and REST clients.
 * Docs & interactive JSON tester: https://suprsonic.ai/switch
 */
exports.SUPRSONIC_DROP_IN_URLS = {
    serpapi: "https://suprsonic.ai/v1/serpapi",
    tavily: "https://suprsonic.ai/v1/tavily",
    exa: "https://suprsonic.ai/v1/exa",
    apify: "https://suprsonic.ai/v1/apify",
    firecrawl: "https://suprsonic.ai/v1/firecrawl",
    hunter: "https://suprsonic.ai/v1/hunter",
    emailValidation: "https://suprsonic.ai/v1/email-validation",
    peopleDataLabs: "https://suprsonic.ai/v1/pdl",
    builtwith: "https://suprsonic.ai/v1/builtwith",
};
class Suprsonic {
    apiKey;
    baseUrl;
    maxCredits;
    maxCostUsd;
    emails;
    profiles;
    companies;
    documents;
    constructor(apiKey, baseUrl = "https://suprsonic.ai", options = {}) {
        validateBudgetLimits(options.maxCredits, options.maxCostUsd);
        const resolved = (apiKey ??
            (typeof process !== "undefined" ? process.env?.SUPRSONIC_API_KEY : undefined) ??
            (0, login_js_1.savedKey)()).trim();
        if (!resolved) {
            throw new Error("Suprsonic API key is required. Run `npx suprsonic login` in a terminal (opens a browser link and saves the key to ~/.config/suprsonic/key), pass apiKey, or set SUPRSONIC_API_KEY. 25 free credits, no card: https://suprsonic.ai/get-api-key?utm_source=typescript-sdk&utm_medium=error");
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
        const generated = (0, generated_js_1.bindGeneratedMethods)(this);
        for (const [name, fn] of Object.entries(generated)) {
            if (!(name in this)) {
                this[name] = fn;
            }
        }
    }
    namespace(capability) {
        return { find: (params) => this.run(capability, params) };
    }
    async parseAgentResponse(resp, raiseOnError = false) {
        const rawText = await resp.text().catch(() => "");
        let body;
        try {
            body = rawText ? JSON.parse(rawText) : {};
        }
        catch {
            const payload = {
                title: `HTTP ${resp.status}`,
                status: resp.status,
                detail: rawText.trim().slice(0, 300) || `Non-JSON response from Suprsonic (HTTP ${resp.status})`,
                is_retriable: resp.status >= 500 || resp.status === 429,
                error_category: resp.status >= 500 ? "transient" : "permanent",
            };
            if (raiseOnError)
                throw new SuprsonicError(payload, resp.status);
            return { success: false, data: null, error: payload, metadata: null, credits_used: 0 };
        }
        // Handle non-envelope responses (401, 402, 429, etc. return {"detail": ...})
        if (body && body.detail && body.success === undefined) {
            const detail = typeof body.detail === "object"
                ? { status: resp.status, ...body.detail }
                : { title: String(body.detail), detail: String(body.detail), status: resp.status };
            if (raiseOnError)
                throw new SuprsonicError(detail, resp.status);
            return { success: false, data: null, error: detail, metadata: null, credits_used: 0 };
        }
        const result = {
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
    async account() {
        const resp = await fetch(`${this.baseUrl}/v1/account`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${this.apiKey}`,
                "User-Agent": `suprsonic-js/${version_js_1.SDK_VERSION}`,
            },
        });
        if (!resp.ok) {
            await this.parseAgentResponse(resp, true);
        }
        const body = (await resp.json());
        const unwrapped = body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
            ? body.data
            : body;
        return unwrapped;
    }
    /** Fetch 1-click signed Stripe Checkout URLs for prepaid credit packs, volume balances, and eligible trials (GET /v1/account/topup, 0 credits). */
    async topup(options = {}) {
        const params = new URLSearchParams();
        if (options.pack)
            params.set("pack", options.pack);
        if (options.source)
            params.set("source", options.source);
        const qs = params.toString();
        const resp = await fetch(`${this.baseUrl}/v1/account/topup${qs ? `?${qs}` : ""}`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${this.apiKey}`,
                "User-Agent": `suprsonic-js/${version_js_1.SDK_VERSION}`,
            },
        });
        if (!resp.ok) {
            await this.parseAgentResponse(resp, true);
        }
        const body = (await resp.json());
        return body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
            ? body.data
            : body;
    }
    /** Read itemized calls, non-gateway debits, refunds, and live balance for programmatic audit (GET /v1/usage, 0 credits). */
    async usage(query = {}) {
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
                "User-Agent": `suprsonic-js/${version_js_1.SDK_VERSION}`,
            },
        });
        if (!resp.ok) {
            await this.parseAgentResponse(resp, true);
        }
        const body = (await resp.json());
        return body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
            ? body.data
            : body;
    }
    /** Reconcile a recurring job's locally delivered items against authoritative server charges (POST /v1/usage/reconcile, 0 credits). */
    async reconcile(payload) {
        const resp = await fetch(`${this.baseUrl}/v1/usage/reconcile`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.apiKey}`,
                "Content-Type": "application/json",
                "User-Agent": `suprsonic-js/${version_js_1.SDK_VERSION}`,
            },
            body: JSON.stringify(payload),
        });
        if (!resp.ok) {
            await this.parseAgentResponse(resp, true);
        }
        const body = (await resp.json());
        return body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
            ? body.data
            : body;
    }
    buildHeaders(options = {}, includeIdempotency = true) {
        const maxCredits = options.maxCredits !== undefined ? options.maxCredits : this.maxCredits;
        const maxCostUsd = options.maxCostUsd !== undefined ? options.maxCostUsd : this.maxCostUsd;
        validateBudgetLimits(maxCredits, maxCostUsd);
        const headers = {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            "User-Agent": `suprsonic-js/${version_js_1.SDK_VERSION}`,
        };
        if (maxCredits !== undefined) {
            headers[exports.MAX_CREDITS_HEADER] = String(maxCredits);
        }
        if (maxCostUsd !== undefined) {
            headers[exports.MAX_COST_USD_HEADER] = String(maxCostUsd);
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
    async validate(capability, params = {}, options = {}) {
        const headers = this.buildHeaders(options, false);
        const resp = await fetch(`${this.baseUrl}/v1/agent/validate`, {
            method: "POST",
            headers,
            body: JSON.stringify({ capability, params }),
        });
        return this.parseAgentResponse(resp, options.raiseOnError);
    }
    /** Send a plain-English request to POST /v1/agent so Suprsonic routes the capability automatically. */
    async ask(request, options = {}) {
        const headers = this.buildHeaders(options, true);
        const resp = await fetch(`${this.baseUrl}/v1/agent`, {
            method: "POST",
            headers,
            body: JSON.stringify({ request }),
        });
        return this.parseAgentResponse(resp, options.raiseOnError);
    }
    /** Call any capability via the Agent API. */
    async run(capability, params = {}, options = {}) {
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
    async videoDownload(urlOrOpts, extraOpts = {}, requestOptions = {}) {
        const merged = typeof urlOrOpts === "string" ? { url: urlOrOpts, ...extraOpts } : { ...urlOrOpts };
        const { wait = false, pollIntervalMs, maxWaitMs = 120_000, ...params } = merged;
        let result = await this.run("video-download", params, requestOptions);
        if (!wait || merged.webhook_url || !result.success || !result.data)
            return result;
        // The key replays the original request. A job check has a different body and needs a fresh answer.
        const { idempotencyKey: _startKey, ...checkOptions } = requestOptions;
        const deadline = Date.now() + maxWaitMs;
        const onItsWay = (data) => data.status === "processing" || data.upload?.state === "waiting";
        while (result.success && result.data && onItsWay(result.data)) {
            const jobId = typeof result.data.job_id === "string" ? result.data.job_id : null;
            if (!jobId || Date.now() >= deadline)
                break;
            const after = result.data.retry_after_seconds;
            const interval = pollIntervalMs ?? (typeof after === "number" && after > 0 ? after * 1000 : 3000);
            const delay = Math.max(0, Math.min(interval, deadline - Date.now()));
            if (delay > 0)
                await new Promise((resolve) => setTimeout(resolve, delay));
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
    async videoWatch(url, opts = {}, requestOptions = {}) {
        const { wait = false, maxWaitMs = 300_000, ...rest } = opts;
        const params = { url, ...rest };
        let result = await this.run("video-watch", params, requestOptions);
        // The key replays the original request. Asking again needs a fresh answer.
        const { idempotencyKey: _startKey, ...againOptions } = requestOptions;
        const deadline = Date.now() + maxWaitMs;
        while (wait && result.success && result.data?.status === "processing" && Date.now() < deadline) {
            if (typeof result.data.source_job_id === "string")
                params.source_job_id = result.data.source_job_id;
            const after = result.data.retry_after_seconds;
            const interval = typeof after === "number" && after > 0 ? after * 1000 : 3000;
            const delay = Math.max(0, Math.min(interval, deadline - Date.now()));
            if (delay > 0)
                await new Promise((resolve) => setTimeout(resolve, delay));
            result = await this.run("video-watch", params, againOptions);
        }
        return result;
    }
    /** Search Google Maps places (20 places/page with address, phone, website, rating, place_id). */
    async googleMaps(query, opts = {}, requestOptions = {}) {
        return this.run("search", { query, mode: "serp", vertical: "maps", ...opts }, requestOptions);
    }
    /** Fetch paginated Google Maps reviews by place_id, data_id, or cid. */
    async googleMapsReviews(query, opts = {}, requestOptions = {}) {
        return this.run("search", { query, mode: "serp", vertical: "reviews", ...opts }, requestOptions);
    }
}
exports.Suprsonic = Suprsonic;
