/**
 * Local loopback HTTP test server and CLI verification workflow for Suprsonic integrations.
 * Zero external dependencies. No upstream client or live fallback in simulated mode.
 */
export declare const SIMULATED_API_KEY = "simulated";
export type VideoTestScenario = "done" | "video_private" | "insufficient_credits";
export declare const VIDEO_TEST_SCENARIOS: readonly VideoTestScenario[];
export declare const VIDEO_DOWNLOAD_FIXTURE: {
    readonly simulated: true;
    readonly method: "POST";
    readonly path: "/v1/agent";
    readonly requests: {
        readonly start: {
            readonly capability: "video-download";
            readonly params: {
                readonly url: "https://source.invalid/demo";
                readonly quality: "720";
                readonly format: "mp4";
                readonly background: true;
            };
        };
        readonly poll: {
            readonly capability: "video-download";
            readonly params: {
                readonly job_id: "vdl_simulated_01";
                readonly background: true;
            };
        };
    };
    readonly scenarios: {
        readonly done: readonly [readonly ["start", "processing"], readonly ["poll", "done"]];
        readonly video_private: readonly [readonly ["start", "processing"], readonly ["poll", "video_private"]];
        readonly insufficient_credits: readonly [readonly ["start", "insufficient_credits"]];
    };
    readonly responses: {
        readonly processing: {
            readonly status: 200;
            readonly body: {
                readonly success: true;
                readonly data: {
                    readonly status: "processing";
                    readonly job_id: "vdl_simulated_01";
                    readonly retry_after_seconds: 20;
                    readonly message: "Simulated download in progress. Send job_id and background=true to check it.";
                };
                readonly error: null;
                readonly metadata: {
                    readonly provider_used: null;
                    readonly providers_tried: readonly [];
                    readonly mode_used: null;
                    readonly response_time_ms: 0;
                    readonly request_id: "req_simulated_start";
                    readonly capability: "video-download";
                    readonly params: null;
                    readonly read_at: null;
                };
                readonly credits_used: 0;
            };
        };
        readonly done: {
            readonly status: 200;
            readonly body: {
                readonly success: true;
                readonly data: {
                    readonly status: "done";
                    readonly job_id: "vdl_simulated_01";
                    readonly download_url: "https://files.invalid/simulated.mp4";
                    readonly expires_at: "2099-01-01T01:00:00+00:00";
                    readonly filename: "simulated.mp4";
                    readonly filesize_mb: 1.5;
                    readonly duration_seconds: 12;
                    readonly quality: "720";
                    readonly format: "mp4";
                    readonly title: "Simulated video";
                    readonly thumbnail_url: "https://files.invalid/simulated.jpg";
                };
                readonly error: null;
                readonly metadata: {
                    readonly provider_used: null;
                    readonly providers_tried: readonly [];
                    readonly mode_used: null;
                    readonly response_time_ms: 0;
                    readonly request_id: "req_simulated_done";
                    readonly capability: "video-download";
                    readonly params: null;
                    readonly read_at: null;
                    readonly credits_remaining: 97;
                };
                readonly credits_used: 3;
            };
        };
        readonly video_private: {
            readonly status: 422;
            readonly body: {
                readonly success: false;
                readonly data: null;
                readonly error: {
                    readonly type: "https://api.o-mega.ai/errors/video-download-failed";
                    readonly title: "Video download failed";
                    readonly status: 422;
                    readonly detail: "Simulated source says this video is private.";
                    readonly is_retriable: false;
                    readonly retry_after_seconds: null;
                    readonly alternative_action: null;
                    readonly error_category: "content_access";
                    readonly code: "video_private";
                    readonly message: "Simulated source says this video is private.";
                };
                readonly metadata: {
                    readonly provider_used: null;
                    readonly providers_tried: readonly [];
                    readonly mode_used: null;
                    readonly response_time_ms: 0;
                    readonly request_id: "req_simulated_private";
                    readonly capability: "video-download";
                    readonly params: null;
                    readonly read_at: null;
                };
                readonly credits_used: 0;
            };
        };
        readonly insufficient_credits: {
            readonly status: 402;
            readonly body: {
                readonly success: false;
                readonly data: null;
                readonly error: {
                    readonly type: "https://api.o-mega.ai/errors/insufficient-credits";
                    readonly title: "Insufficient Suprsonic API credits";
                    readonly status: 402;
                    readonly detail: "The simulated account has too few credits.";
                    readonly is_retriable: false;
                    readonly retry_after_seconds: null;
                    readonly alternative_action: "Check the simulated balance at https://account.invalid/credits.";
                    readonly payment_url: "https://account.invalid/credits";
                    readonly error_category: "billing";
                    readonly message: "The simulated account has too few credits. Check the simulated balance at https://account.invalid/credits.";
                };
                readonly metadata: {
                    readonly provider_used: null;
                    readonly providers_tried: readonly [];
                    readonly mode_used: null;
                    readonly response_time_ms: 0;
                    readonly request_id: "req_simulated_credits";
                    readonly capability: null;
                    readonly params: null;
                    readonly read_at: null;
                };
                readonly credits_used: 0;
            };
        };
    };
};
export declare function simulatedMp4Bytes(): Uint8Array;
export interface VideoTestServer {
    readonly baseUrl: string;
    readonly port: number;
    readonly scenario: VideoTestScenario;
    close(): Promise<void>;
}
/**
 * Start a loopback-only local HTTP server that simulates one background MP4 video-download job.
 * Accepts Authorization: Bearer simulated on POST /v1/agent or POST /v1/video/download.
 */
export declare function startVideoTestServer(scenario?: VideoTestScenario, options?: {
    port?: number;
}): Promise<VideoTestServer>;
export interface TestingCliIo {
    say?: (msg: string) => void;
    err?: (msg: string) => void;
    baseUrl?: string;
}
/** `npx suprsonic serve [--port 8765] [--scenario done|video_private|insufficient_credits]` */
export declare function runServeCommand(argv: string[], io?: TestingCliIo): Promise<number>;
/**
 * `npx suprsonic test-video [--output sample.mp4] [--scenario done|video_private|insufficient_credits]`
 * `npx suprsonic test-video --check --url <url> [--max-credits <n>]`
 * `npx suprsonic test-video --live --url <url> --max-credits <n> --start-key <id> --output <file>`
 */
export declare function runTestVideoCommand(argv: string[], io?: TestingCliIo): Promise<number>;
/** `npx suprsonic validate <capability> '<json>' [--max-credits <n>] [--max-cost-usd <n>]` */
export declare function runValidateCommand(argv: string[], io?: TestingCliIo): Promise<number>;
