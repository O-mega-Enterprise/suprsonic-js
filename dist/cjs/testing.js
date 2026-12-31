"use strict";
/**
 * Local loopback HTTP test server and CLI verification workflow for Suprsonic integrations.
 * Zero external dependencies. No upstream client or live fallback in simulated mode.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VIDEO_DOWNLOAD_FIXTURE = exports.VIDEO_TEST_SCENARIOS = exports.SIMULATED_API_KEY = void 0;
exports.simulatedMp4Bytes = simulatedMp4Bytes;
exports.startVideoTestServer = startVideoTestServer;
exports.runServeCommand = runServeCommand;
exports.runTestVideoCommand = runTestVideoCommand;
exports.runValidateCommand = runValidateCommand;
const node_fs_1 = __importDefault(require("node:fs"));
const node_http_1 = __importDefault(require("node:http"));
const node_path_1 = __importDefault(require("node:path"));
const index_js_1 = require("./index.js");
const login_js_1 = require("./login.js");
exports.SIMULATED_API_KEY = "simulated";
exports.VIDEO_TEST_SCENARIOS = [
    "done",
    "video_private",
    "insufficient_credits",
];
exports.VIDEO_DOWNLOAD_FIXTURE = {
    "simulated": true,
    "method": "POST",
    "path": "/v1/agent",
    "requests": {
        "start": {
            "capability": "video-download",
            "params": {
                "url": "https://source.invalid/demo",
                "quality": "720",
                "format": "mp4",
                "background": true
            }
        },
        "poll": {
            "capability": "video-download",
            "params": {
                "job_id": "vdl_simulated_01",
                "background": true
            }
        }
    },
    "scenarios": {
        "done": [
            [
                "start",
                "processing"
            ],
            [
                "poll",
                "done"
            ]
        ],
        "video_private": [
            [
                "start",
                "processing"
            ],
            [
                "poll",
                "video_private"
            ]
        ],
        "insufficient_credits": [
            [
                "start",
                "insufficient_credits"
            ]
        ]
    },
    "responses": {
        "processing": {
            "status": 200,
            "body": {
                "success": true,
                "data": {
                    "status": "processing",
                    "job_id": "vdl_simulated_01",
                    "retry_after_seconds": 20,
                    "message": "Simulated download in progress. Send job_id and background=true to check it."
                },
                "error": null,
                "metadata": {
                    "provider_used": null,
                    "providers_tried": [],
                    "mode_used": null,
                    "response_time_ms": 0,
                    "request_id": "req_simulated_start",
                    "capability": "video-download",
                    "params": null,
                    "read_at": null
                },
                "credits_used": 0
            }
        },
        "done": {
            "status": 200,
            "body": {
                "success": true,
                "data": {
                    "status": "done",
                    "job_id": "vdl_simulated_01",
                    "download_url": "https://files.invalid/simulated.mp4",
                    "expires_at": "2099-01-01T01:00:00+00:00",
                    "filename": "simulated.mp4",
                    "filesize_mb": 1.5,
                    "duration_seconds": 12,
                    "quality": "720",
                    "format": "mp4",
                    "title": "Simulated video",
                    "thumbnail_url": "https://files.invalid/simulated.jpg"
                },
                "error": null,
                "metadata": {
                    "provider_used": null,
                    "providers_tried": [],
                    "mode_used": null,
                    "response_time_ms": 0,
                    "request_id": "req_simulated_done",
                    "capability": "video-download",
                    "params": null,
                    "read_at": null,
                    "credits_remaining": 97
                },
                "credits_used": 3
            }
        },
        "video_private": {
            "status": 422,
            "body": {
                "success": false,
                "data": null,
                "error": {
                    "type": "https://api.o-mega.ai/errors/video-download-failed",
                    "title": "Video download failed",
                    "status": 422,
                    "detail": "Simulated source says this video is private.",
                    "is_retriable": false,
                    "retry_after_seconds": null,
                    "alternative_action": null,
                    "error_category": "content_access",
                    "code": "video_private",
                    "message": "Simulated source says this video is private."
                },
                "metadata": {
                    "provider_used": null,
                    "providers_tried": [],
                    "mode_used": null,
                    "response_time_ms": 0,
                    "request_id": "req_simulated_private",
                    "capability": "video-download",
                    "params": null,
                    "read_at": null
                },
                "credits_used": 0
            }
        },
        "insufficient_credits": {
            "status": 402,
            "body": {
                "success": false,
                "data": null,
                "error": {
                    "type": "https://api.o-mega.ai/errors/insufficient-credits",
                    "title": "Insufficient Suprsonic API credits",
                    "status": 402,
                    "detail": "The simulated account has too few credits.",
                    "is_retriable": false,
                    "retry_after_seconds": null,
                    "alternative_action": "Check the simulated balance at https://account.invalid/credits.",
                    "payment_url": "https://account.invalid/credits",
                    "error_category": "billing",
                    "message": "The simulated account has too few credits. Check the simulated balance at https://account.invalid/credits."
                },
                "metadata": {
                    "provider_used": null,
                    "providers_tried": [],
                    "mode_used": null,
                    "response_time_ms": 0,
                    "request_id": "req_simulated_credits",
                    "capability": null,
                    "params": null,
                    "read_at": null
                },
                "credits_used": 0
            }
        }
    }
};
const SIMULATED_MP4_BASE64 = "AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAObbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAA" +
    "AAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAA" +
    "AsV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAA" +
    "AAAAAAAAAAAAAABAAAAABQAAAALQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAQAAABAAAAAAI9bWRpYQAAACBtZGhk" +
    "AAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAAB6G1p" +
    "bmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAahzdGJsAAAAwHN0c2QA" +
    "AAAAAAAAAQAAALBhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAABQAC0ABIAAAASAAAAAAAAAABFUxhdmM2My4yNC4xMDAgbGli" +
    "eDI2NAAAAAAAAAAAAAAAGP//AAAANmF2Y0MBZAAf/+EAGmdkAB+s2YBQBbsBEAAAAwAQAAADAQDxgxmgAQAFaOl7LIv9+PgAAAAA" +
    "EHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAAShAAAAAAAAAAGHN0dHMAAAAAAAAAAQAAABAAAAgAAAAAFHN0c3MAAAAAAAAAAQAA" +
    "AAEAAAAwY3R0cwAAAAAAAAAEAAAABQAAEAAAAAABAAAYAAAAAAEAAAgAAAAACQAAEAAAAAAcc3RzYwAAAAAAAAABAAAAAQAAABAA" +
    "AAABAAAAVHN0c3oAAAAAAAAAAAAAABAAAAt3AAAA6AAAAIQAAABoAAAAXwAAAMsAAABhAAAAiQAAAG0AAABQAAAAZQAAAIIAAABX" +
    "AAAAWwAAAHsAAABUAAAAFHN0Y28AAAAAAAAAAQAAA8sAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBw" +
    "bAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYzLjE2LjEwMAAAAAhmcmVlAAASjG1kYXQAAAKu" +
    "BgX//6rcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY1IHIzMjIyIGIzNTYwNWEgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVj" +
    "IC0gQ29weWxlZnQgMjAwMy0yMDI1IC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9" +
    "MSByZWY9NSBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MTEzIG1lPWhleCBzdWJtZT04IHBzeT0xIHBzeV9yZD0xLjAwOjAu" +
    "MDAgbWl4ZWRfcmVmPTEgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0yIDh4OGRjdD0xIGNxbT0wIGRlYWR6b25lPTIx" +
    "LDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRocmVhZHM9MjIgbG9va2FoZWFkX3RocmVhZHM9MyBzbGljZWRf" +
    "dGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAg" +
    "YmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MyB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWln" +
    "aHRwPTIga2V5aW50PTI1MCBrZXlpbnRfbWluPTggc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD01MCBy" +
    "Yz1jcmYgbWJ0cmVlPTEgY3JmPTI2LjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAg" +
    "YXE9MToxLjAwAIAAAAjBZYiEAH927CE63rHQ/iklo3H2yKAKuc6gZAizs5KW4+f1Hq1gEqSTWx9ylKzZ/HV+L4aocOW/MQnPEyqI" +
    "JXs1YwEsNFWkpmrWFvvAquHOVPXofi5reQAABw4beL1sotbyFlq9jN1rDfe+aRLAASKUWUG8IL3nA24RrSgZ7VyiYj3xnUNvWM9f" +
    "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" +
    "Y9l2f52WuhaU+20=";
function simulatedMp4Bytes() {
    return new Uint8Array(Buffer.from(SIMULATED_MP4_BASE64, "base64"));
}
function deepEqual(a, b) {
    if (a === b)
        return true;
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object")
        return false;
    if (Array.isArray(a) !== Array.isArray(b))
        return false;
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
    }
    const ao = a;
    const bo = b;
    const ak = Object.keys(ao);
    const bk = Object.keys(bo);
    return ak.length === bk.length && ak.every((k) => Object.prototype.hasOwnProperty.call(bo, k) && deepEqual(ao[k], bo[k]));
}
function clone(value) {
    return JSON.parse(JSON.stringify(value));
}
class SimulatedJob {
    steps;
    sample;
    started = false;
    startKey = null;
    startBody = null;
    collected = false;
    constructor(scenario) {
        if (!exports.VIDEO_TEST_SCENARIOS.includes(scenario)) {
            throw new Error(`Unknown simulated video outcome: ${String(scenario)}`);
        }
        this.steps = exports.VIDEO_DOWNLOAD_FIXTURE.scenarios[scenario];
        this.sample = Buffer.from(SIMULATED_MP4_BASE64, "base64");
    }
    reply(name, origin) {
        const responses = exports.VIDEO_DOWNLOAD_FIXTURE.responses;
        const response = clone(responses[name]);
        const body = response.body;
        if (name === "processing") {
            body.data.retry_after_seconds = 0;
        }
        if (name === "done") {
            Object.assign(body.data, {
                download_url: `${origin}/simulated.mp4`,
                duration_seconds: 2,
                filesize_mb: this.sample.length / 1_000_000,
                thumbnail_url: null,
            });
            if (this.collected) {
                body.credits_used = 0;
            }
            this.collected = true;
        }
        return { status: response.status, body, replayed: false };
    }
    problem(status, detail) {
        const body = clone(exports.VIDEO_DOWNLOAD_FIXTURE.responses.video_private.body);
        body.metadata.request_id = "req_simulated_invalid";
        body.error = {
            status,
            title: "Simulated request failed",
            detail,
            message: detail,
            is_retriable: false,
            error_category: "permanent",
        };
        return { status, body, replayed: false };
    }
    call(sent, key, origin) {
        const start = exports.VIDEO_DOWNLOAD_FIXTURE.requests.start;
        if (!sent ||
            typeof sent !== "object" ||
            Array.isArray(sent) ||
            sent.capability !== start.capability ||
            !sent.params ||
            typeof sent.params !== "object" ||
            Array.isArray(sent.params)) {
            return this.problem(400, "Send capability video-download and a params object.");
        }
        const bodyObj = sent;
        const params = bodyObj.params;
        if (this.started && key && key === this.startKey) {
            if (!deepEqual(bodyObj, this.startBody)) {
                return this.problem(422, "This Idempotency-Key already started a job. Omit it on a job_id check.");
            }
            const replay = this.reply(this.steps[0][1], origin);
            return { ...replay, replayed: true };
        }
        if (params.background !== true) {
            return this.problem(400, "Send background=true on the start and each job_id check.");
        }
        for (const field of ["format", "quality"]) {
            if (field in params && params[field] !== start.params[field]) {
                return this.problem(400, `The local fixture expects ${field}=${start.params[field]}.`);
            }
        }
        if ("job_id" in params) {
            const allowedPoll = new Set(["job_id", "background", "quality", "format"]);
            if (Object.keys(params).some((k) => !allowedPoll.has(k))) {
                return this.problem(400, "Check the job with job_id instead of url or delivery options.");
            }
            if (!this.started || params.job_id !== exports.VIDEO_DOWNLOAD_FIXTURE.requests.poll.params.job_id) {
                return this.problem(422, "Use the job_id this server returned when you started the download.");
            }
            return this.reply(this.steps[1][1], origin);
        }
        const allowedStart = new Set(Object.keys(start.params));
        if (Object.keys(params).some((k) => !allowedStart.has(k)) ||
            typeof params.url !== "string" ||
            !params.url.trim()) {
            return this.problem(400, "Send a video url. This simulation supports whole background MP4 files only.");
        }
        if (this.started && !deepEqual(this.startBody, bodyObj)) {
            return this.problem(409, "This server holds one job. Start a new test server for a different request.");
        }
        const answer = this.reply(this.steps[0][1], origin);
        if (answer.status === 200 && !this.started) {
            this.started = true;
            this.startKey = key;
            this.startBody = clone(bodyObj);
        }
        return answer;
    }
}
/**
 * Start a loopback-only local HTTP server that simulates one background MP4 video-download job.
 * Accepts Authorization: Bearer simulated on POST /v1/agent or POST /v1/video/download.
 */
async function startVideoTestServer(scenario = "done", options = {}) {
    const job = new SimulatedJob(scenario);
    let host = "";
    let origin = "";
    const sendBytes = (res, status, raw, contentType, extra = {}) => {
        res.writeHead(status, {
            "Content-Type": contentType,
            "Content-Length": String(raw.length),
            "X-Suprsonic-Simulation": "true",
            "Cache-Control": "no-store",
            ...extra,
        });
        res.end(raw);
    };
    const sendReply = (res, reply) => {
        const headers = {
            "X-Credits-Used": String(reply.body.credits_used ?? 0),
            "X-Request-Id": String(reply.body.metadata?.request_id ?? "req_simulated"),
        };
        if (reply.replayed) {
            headers["Idempotent-Replayed"] = "true";
        }
        sendBytes(res, reply.status, Buffer.from(JSON.stringify(reply.body), "utf8"), "application/json", headers);
    };
    const server = node_http_1.default.createServer((req, res) => {
        req.setTimeout(10_000);
        const reqHost = req.headers.host || "";
        const reqPath = (req.url || "").split("?")[0];
        if (req.method === "GET") {
            if (reqHost !== host || reqPath !== "/simulated.mp4" || !job.collected) {
                sendReply(res, job.problem(404, "Collect the completed job first."));
                return;
            }
            sendBytes(res, 200, job.sample, "video/mp4");
            return;
        }
        if (req.method !== "POST") {
            sendReply(res, job.problem(405, "Use POST /v1/agent or /v1/video/download."));
            return;
        }
        if (reqHost !== host || (reqPath !== exports.VIDEO_DOWNLOAD_FIXTURE.path && reqPath !== "/v1/video/download")) {
            sendReply(res, job.problem(404, "Use POST /v1/agent or /v1/video/download on the printed local URL."));
            return;
        }
        if (req.headers.authorization !== `Bearer ${exports.SIMULATED_API_KEY}`) {
            sendReply(res, job.problem(401, "Set Authorization to Bearer simulated. Keep live keys out of tests."));
            return;
        }
        const contentType = (req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
        if (contentType !== "application/json") {
            sendReply(res, job.problem(415, "Send Content-Type application/json."));
            return;
        }
        const lengthHeader = req.headers["content-length"];
        const declaredSize = lengthHeader ? Number(lengthHeader) : 0;
        if (!Number.isInteger(declaredSize) || declaredSize <= 0 || declaredSize > 65536 || req.headers["transfer-encoding"]) {
            sendReply(res, job.problem(400, "Send a JSON request with a Content-Length of 1 to 65536 bytes."));
            return;
        }
        const chunks = [];
        let total = 0;
        let failed = false;
        req.on("data", (chunk) => {
            total += chunk.length;
            if (total > 65536) {
                failed = true;
                sendReply(res, job.problem(400, "Send a JSON request with a Content-Length of 1 to 65536 bytes."));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on("end", () => {
            if (failed)
                return;
            let parsed;
            try {
                parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            }
            catch {
                sendReply(res, job.problem(400, "Send valid JSON."));
                return;
            }
            if (reqPath === "/v1/video/download") {
                parsed = { capability: "video-download", params: parsed };
            }
            const keyHeader = req.headers["idempotency-key"];
            const key = typeof keyHeader === "string" ? keyHeader : null;
            sendReply(res, job.call(parsed, key, origin));
        });
    });
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(options.port ?? 0, "127.0.0.1", () => {
            server.removeListener("error", reject);
            const addr = server.address();
            if (!addr || typeof addr === "string") {
                reject(new Error("Could not determine local server address"));
                return;
            }
            host = `127.0.0.1:${addr.port}`;
            origin = `http://${host}`;
            resolve();
        });
    });
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    return {
        baseUrl: origin,
        port,
        scenario,
        close: () => new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        }),
    };
}
function parseNonNegativeInt(raw, flag) {
    if (!/^\d+$/.test(raw)) {
        throw new Error(`${flag} must be a non-negative integer`);
    }
    return Number.parseInt(raw, 10);
}
function parseNonNegativeFloat(raw, flag) {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
        throw new Error(`${flag} must be a non-negative number`);
    }
    return num;
}
function parseScenario(raw) {
    if (!exports.VIDEO_TEST_SCENARIOS.includes(raw)) {
        throw new Error(`--scenario must be one of: ${exports.VIDEO_TEST_SCENARIOS.join(", ")}`);
    }
    return raw;
}
function printFundingOutcome(data, say) {
    const funding = data.funding ?? {};
    say(`Checked the request for free. ${funding.summary || funding.status || "ok"}`);
    if (funding.status !== "covered" && funding.offer?.id) {
        // Never print a private signed checkout URL in a terminal; link to the pack after sign-in.
        const params = new URLSearchParams({
            buy_pack: String(funding.offer.id),
            utm_source: "typescript-sdk",
            utm_campaign: "integration_test",
        });
        say(`Review this option at https://suprsonic.ai/get-api-key?${params.toString()}`);
    }
}
async function collectVideo(client, params, startKey, outputPath, simulated, say) {
    let result = await client.run("video-download", params, {
        idempotencyKey: startKey,
        raiseOnError: true,
    });
    let data = (result.data ?? {});
    const deadline = Date.now() + 120_000;
    while (data.status === "processing") {
        say(`Processing job ${data.job_id}. ${result.credits_used} credits on this response.`);
        const delayMs = simulated ? 0 : Math.max(0, Number(data.retry_after_seconds || 3) * 1000);
        if (Date.now() + delayMs > deadline) {
            say("Still processing. Check this job_id without the start key to collect it.");
            return 2;
        }
        if (delayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        result = await client.run("video-download", { job_id: data.job_id, background: true }, { raiseOnError: true });
        data = (result.data ?? {});
    }
    if (data.status !== "done" || typeof data.download_url !== "string" || !data.download_url) {
        throw new Error("Expected a completed job and a download_url.");
    }
    say(`Job ${data.job_id} returned ${result.credits_used} ${simulated ? "simulated " : ""}credits used.`);
    // Separate unauthenticated fetch: never send the Suprsonic API key to a file URL.
    const fileResp = await fetch(data.download_url, {
        method: "GET",
        redirect: simulated ? "error" : "follow",
    });
    if (!fileResp.ok) {
        throw new Error(`File request failed with HTTP ${fileResp.status}`);
    }
    const bytes = Buffer.from(await fileResp.arrayBuffer());
    if (bytes.length === 0) {
        throw new Error("The file was empty.");
    }
    const fd = node_fs_1.default.openSync(outputPath, "wx");
    try {
        node_fs_1.default.writeFileSync(fd, bytes);
    }
    catch (writeErr) {
        node_fs_1.default.closeSync(fd);
        try {
            node_fs_1.default.unlinkSync(outputPath);
        }
        catch {
            // Ignore cleanup error.
        }
        throw writeErr;
    }
    node_fs_1.default.closeSync(fd);
    say(`Saved ${bytes.length} bytes to ${outputPath}.`);
    return 0;
}
/** `npx suprsonic serve [--port 8765] [--scenario done|video_private|insufficient_credits]` */
async function runServeCommand(argv, io = {}) {
    const say = io.say ?? ((m) => console.log(m));
    const err = io.err ?? ((m) => console.error(m));
    let port = 0;
    let scenario = "done";
    try {
        for (let i = 0; i < argv.length; i++) {
            const arg = argv[i];
            if (arg === "-h" || arg === "--help") {
                say([
                    "Usage: npx suprsonic serve [--port 8765] [--scenario done|video_private|insufficient_credits]",
                    "",
                    "Runs a local loopback HTTP test server for one background MP4 video-download job.",
                    "Set Authorization: Bearer simulated. Never fetches the source URL or spends credits.",
                ].join("\n"));
                return 0;
            }
            else if (arg === "--port" && argv[i + 1]) {
                port = parseNonNegativeInt(argv[++i], "--port");
            }
            else if (arg.startsWith("--port=")) {
                port = parseNonNegativeInt(arg.slice("--port=".length), "--port");
            }
            else if (arg === "--scenario" && argv[i + 1]) {
                scenario = parseScenario(argv[++i]);
            }
            else if (arg.startsWith("--scenario=")) {
                scenario = parseScenario(arg.slice("--scenario=".length));
            }
            else {
                throw new Error(`Unknown option: ${arg}`);
            }
        }
        const server = await startVideoTestServer(scenario, { port });
        say(`SIMULATED ${scenario}. Base URL ${server.baseUrl} | Authorization: Bearer ${exports.SIMULATED_API_KEY}`);
        say("One background MP4 job. Stop with Ctrl+C.");
        await new Promise((resolve) => {
            const stop = () => {
                server.close().finally(resolve);
            };
            process.once("SIGINT", stop);
            process.once("SIGTERM", stop);
        });
        return 0;
    }
    catch (e) {
        err(e instanceof Error ? e.message : String(e));
        return 1;
    }
}
/**
 * `npx suprsonic test-video [--output sample.mp4] [--scenario done|video_private|insufficient_credits]`
 * `npx suprsonic test-video --check --url <url> [--max-credits <n>]`
 * `npx suprsonic test-video --live --url <url> --max-credits <n> --start-key <id> --output <file>`
 */
async function runTestVideoCommand(argv, io = {}) {
    const say = io.say ?? ((m) => console.log(m));
    const err = io.err ?? ((m) => console.error(m));
    const baseUrl = (io.baseUrl ?? login_js_1.DEFAULT_BASE_URL).replace(/\/$/, "");
    let scenario = "done";
    let url;
    let output = "example.mp4";
    let check = false;
    let live = false;
    let maxCredits;
    let startKey;
    try {
        for (let i = 0; i < argv.length; i++) {
            const arg = argv[i];
            if (arg === "-h" || arg === "--help") {
                say([
                    "Usage:",
                    "  npx suprsonic test-video [--output sample.mp4] [--scenario done|video_private|insufficient_credits]",
                    "  npx suprsonic test-video --check --url <url> [--max-credits <n>]",
                    "  npx suprsonic test-video --live --url <url> --max-credits <n> --start-key <id> --output <file>",
                ].join("\n"));
                return 0;
            }
            else if (arg === "--check") {
                check = true;
            }
            else if (arg === "--live") {
                live = true;
            }
            else if (arg === "--scenario" && argv[i + 1]) {
                scenario = parseScenario(argv[++i]);
            }
            else if (arg.startsWith("--scenario=")) {
                scenario = parseScenario(arg.slice("--scenario=".length));
            }
            else if (arg === "--url" && argv[i + 1]) {
                url = argv[++i];
            }
            else if (arg.startsWith("--url=")) {
                url = arg.slice("--url=".length);
            }
            else if (arg === "--output" && argv[i + 1]) {
                output = argv[++i];
            }
            else if (arg.startsWith("--output=")) {
                output = arg.slice("--output=".length);
            }
            else if (arg === "--max-credits" && argv[i + 1]) {
                maxCredits = parseNonNegativeInt(argv[++i], "--max-credits");
            }
            else if (arg.startsWith("--max-credits=")) {
                maxCredits = parseNonNegativeInt(arg.slice("--max-credits=".length), "--max-credits");
            }
            else if (arg === "--start-key" && argv[i + 1]) {
                startKey = argv[++i];
            }
            else if (arg.startsWith("--start-key=")) {
                startKey = arg.slice("--start-key=".length);
            }
            else {
                throw new Error(`Unknown option: ${arg}`);
            }
        }
        if (check && live) {
            throw new Error("Choose either --check or --live, not both.");
        }
        if ((check || live) && (!url || !url.trim() || scenario !== "done")) {
            throw new Error("Use --url with a real source and omit --scenario for online requests.");
        }
        if (live && (!(startKey || "").trim() || maxCredits === undefined)) {
            throw new Error("--live requires --max-credits and a unique --start-key.");
        }
        const outputPath = node_path_1.default.resolve(output);
        if (!check) {
            const parent = node_path_1.default.dirname(outputPath);
            if (!node_fs_1.default.existsSync(parent) || !node_fs_1.default.statSync(parent).isDirectory() || node_fs_1.default.existsSync(outputPath)) {
                throw new Error("Choose an unused output filename in an existing directory.");
            }
        }
        const params = {
            ...exports.VIDEO_DOWNLOAD_FIXTURE.requests.start.params,
            ...(url ? { url } : {}),
        };
        if (!check && !live) {
            say("SIMULATED. Local HTTP only. No account or credits used.");
            const server = await startVideoTestServer(scenario);
            try {
                const client = new index_js_1.Suprsonic(exports.SIMULATED_API_KEY, server.baseUrl);
                return await collectVideo(client, params, "test-start", outputPath, true, say);
            }
            finally {
                await server.close();
            }
        }
        const client = new index_js_1.Suprsonic(undefined, baseUrl, { maxCredits, maxCostUsd: 0 });
        const validation = await client.validate("video-download", params, { raiseOnError: true });
        const data = (validation.data ?? {});
        if (data.validated !== true || data.executed !== false || validation.credits_used !== 0) {
            throw new Error("No validation receipt. Stopping before execution.");
        }
        printFundingOutcome(data, say);
        const funding = data.funding ?? {};
        if (funding.status !== "covered") {
            return 1;
        }
        if (check) {
            say("No video requested. To spend credits, use --live with --max-credits and --start-key.");
            return 0;
        }
        const estimate = data.estimate ?? {};
        if (estimate.max_usd !== 0 || estimate.max_credits == null || estimate.max_credits > maxCredits) {
            throw new Error("The estimated charge is outside your approval. Stopping.");
        }
        say(`LIVE. Requesting one MP4 with a limit of ${maxCredits} credits.`);
        return await collectVideo(client, params, startKey.trim(), outputPath, false, say);
    }
    catch (e) {
        if (e instanceof index_js_1.SuprsonicError) {
            err(`HTTP ${e.status} ${e.code || e.name}. ${e.message}`);
        }
        else {
            err(e instanceof Error ? e.message : String(e));
        }
        return 1;
    }
}
/** `npx suprsonic validate <capability> '<json>' [--max-credits <n>] [--max-cost-usd <n>]` */
async function runValidateCommand(argv, io = {}) {
    const say = io.say ?? ((m) => console.log(m));
    const err = io.err ?? ((m) => console.error(m));
    const baseUrl = (io.baseUrl ?? login_js_1.DEFAULT_BASE_URL).replace(/\/$/, "");
    const positional = [];
    let maxCredits;
    let maxCostUsd;
    try {
        for (let i = 0; i < argv.length; i++) {
            const arg = argv[i];
            if (arg === "-h" || arg === "--help") {
                say([
                    "Usage: npx suprsonic validate <capability> '<json-params>' [--max-credits <n>] [--max-cost-usd <n>]",
                    "",
                    "Validates any named Suprsonic capability request against POST /v1/agent/validate (0 credits).",
                    "Catches misspelled fields, invalid URLs, and spending-limit violations before live execution.",
                ].join("\n"));
                return 0;
            }
            else if (arg === "--max-credits" && argv[i + 1]) {
                maxCredits = parseNonNegativeInt(argv[++i], "--max-credits");
            }
            else if (arg.startsWith("--max-credits=")) {
                maxCredits = parseNonNegativeInt(arg.slice("--max-credits=".length), "--max-credits");
            }
            else if (arg === "--max-cost-usd" && argv[i + 1]) {
                maxCostUsd = parseNonNegativeFloat(argv[++i], "--max-cost-usd");
            }
            else if (arg.startsWith("--max-cost-usd=")) {
                maxCostUsd = parseNonNegativeFloat(arg.slice("--max-cost-usd=".length), "--max-cost-usd");
            }
            else if (arg.startsWith("-")) {
                throw new Error(`Unknown option: ${arg}`);
            }
            else {
                positional.push(arg);
            }
        }
        if (positional.length < 2) {
            throw new Error("Usage: npx suprsonic validate <capability> '<json-params>' [--max-credits <n>] [--max-cost-usd <n>]");
        }
        const capability = positional[0];
        let params;
        try {
            params = JSON.parse(positional[1]);
        }
        catch {
            throw new Error("Second argument must be a valid JSON object of capability params.");
        }
        if (!params || typeof params !== "object" || Array.isArray(params)) {
            throw new Error("Capability params must be a JSON object.");
        }
        const client = new index_js_1.Suprsonic(undefined, baseUrl, { maxCredits, maxCostUsd });
        const result = await client.validate(capability, params, { raiseOnError: true });
        const data = (result.data ?? {});
        if (data.validated !== true || data.executed !== false || result.credits_used !== 0) {
            throw new Error("Unexpected response from /v1/agent/validate.");
        }
        printFundingOutcome(data, say);
        const est = data.estimate ?? {};
        const status = data.funding?.status ?? "unknown";
        say(`Capability: ${capability} | Estimate: ${est.min_credits ?? "?"}-${est.max_credits ?? "?"} credits | Status: ${status}`);
        return status === "covered" || status === "needs_details" ? 0 : 1;
    }
    catch (e) {
        if (e instanceof index_js_1.SuprsonicError) {
            err(`HTTP ${e.status} ${e.code || e.name}. ${e.message}`);
        }
        else {
            err(e instanceof Error ? e.message : String(e));
        }
        return 1;
    }
}
