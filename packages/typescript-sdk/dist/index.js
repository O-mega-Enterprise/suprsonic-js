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
import { bindGeneratedMethods } from "./generated.js";
export const SDK_VERSION = "0.3.5";
export class SuprsonicError extends Error {
    status;
    detail;
    errorCategory;
    isRetriable;
    retryAfterSeconds;
    constructor(payload, fallbackStatus = 500) {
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
};
export class Suprsonic {
    apiKey;
    baseUrl;
    emails;
    profiles;
    companies;
    documents;
    constructor(apiKey, baseUrl = "https://suprsonic.ai") {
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
                this[name] = fn;
            }
        }
    }
    namespace(capability) {
        return { find: (params) => this.run(capability, params) };
    }
    /** Call any capability via the Agent API. */
    async run(capability, params = {}) {
        const resp = await fetch(`${this.baseUrl}/v1/agent`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.apiKey}`,
                "Content-Type": "application/json",
                "User-Agent": `suprsonic-js/${SDK_VERSION}`,
            },
            body: JSON.stringify({ capability, params }),
        });
        const body = await resp.json();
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
