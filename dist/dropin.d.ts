/**
 * Drop-in SerpAPI, Tavily, and Firecrawl TypeScript/JavaScript clients backed by Suprsonic.
 *
 * All three clients reuse Suprsonic's API key resolution (explicit key, SUPRSONIC_API_KEY,
 * vendor-specific fallback env var, or `~/.config/suprsonic/key` from `npx suprsonic login`)
 * and surface Suprsonic's live 1-click signed Stripe checkout URL on HTTP 402 responses.
 * Failed calls always cost 0 credits.
 */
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
export declare class GoogleSearch {
    private readonly apiKey;
    private readonly apiUrl;
    private readonly params;
    constructor(params: SerpApiParams, options?: {
        apiUrl?: string;
    });
    getJson(): Promise<Record<string, unknown>>;
    getDict(): Promise<Record<string, unknown>>;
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
export declare class TavilyClient {
    private readonly apiKey;
    private readonly apiUrl;
    constructor(apiKeyOrOptions?: string | DropInClientOptions);
    search(query: string, options?: TavilySearchOptions): Promise<Record<string, unknown>>;
    extract(urls: string | string[], extra?: Record<string, unknown>): Promise<Record<string, unknown>>;
}
export interface FirecrawlScrapeParams extends Record<string, unknown> {
    formats?: string[];
    onlyMainContent?: boolean;
    waitFor?: number;
}
/** Drop-in replacement for FirecrawlApp backed by Suprsonic (`/v1/firecrawl/v1/scrape`). */
export declare class FirecrawlApp {
    private readonly apiKey;
    private readonly apiUrl;
    constructor(apiKeyOrOptions?: string | DropInClientOptions);
    scrapeUrl(url: string, params?: FirecrawlScrapeParams): Promise<Record<string, unknown>>;
    scrape(url: string, params?: FirecrawlScrapeParams): Promise<Record<string, unknown>>;
}
