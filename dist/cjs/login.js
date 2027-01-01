"use strict";
/**
 * `npx suprsonic login`: connect this machine to a Suprsonic account with nothing to copy.
 *
 * Shows one link (RFC 8628 device authorization). Once approved in a browser, saves the API key
 * to `~/.config/suprsonic/key` (mode 0600), shared with `uvx suprsonic login`, `suprsonic-mcp`,
 * `suprsonic-ai-sdk`, and the Suprsonic VS Code, Raycast, Alfred, and Obsidian tools.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignInError = exports.DEVICE_GRANT_TYPE = exports.DEFAULT_BASE_URL = void 0;
exports.keyFilePath = keyFilePath;
exports.savedKey = savedKey;
exports.saveKey = saveKey;
exports.signIn = signIn;
exports.runCli = runCli;
const topup_js_1 = require("./topup.js");
const node_fs_1 = __importDefault(require("node:fs"));
const node_os_1 = __importDefault(require("node:os"));
const node_path_1 = __importDefault(require("node:path"));
const version_js_1 = require("./version.js");
exports.DEFAULT_BASE_URL = "https://suprsonic.ai";
exports.DEVICE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";
const CLI_VERSION = version_js_1.SDK_VERSION;
const CLI_USER_AGENT = `suprsonic-js/${CLI_VERSION}`;
const STARTER_PACK_URL = "https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=npm&utm_medium=cli&utm_campaign=low_credits";
const PRO_TRIAL_URL = "https://suprsonic.ai/app/subscription?plan=pro&utm_source=npm&utm_medium=cli&utm_campaign=low_credits";
class SignInError extends Error {
    constructor(message) {
        super(message);
        this.name = "SignInError";
    }
}
exports.SignInError = SignInError;
/** Where the machine's saved Suprsonic API key lives (`$XDG_CONFIG_HOME/suprsonic/key` or `~/.config/suprsonic/key`). */
function keyFilePath() {
    const configRoot = (process.env.XDG_CONFIG_HOME || "").trim() || node_path_1.default.join(node_os_1.default.homedir(), ".config");
    return node_path_1.default.join(configRoot, "suprsonic", "key");
}
/** Read the saved Suprsonic API key from disk, or return an empty string if none is present. */
function savedKey() {
    try {
        return node_fs_1.default.readFileSync(keyFilePath(), "utf8").trim();
    }
    catch {
        return "";
    }
}
/** Atomically save the API key to `~/.config/suprsonic/key` with `0600` permissions. */
function saveKey(key) {
    const target = keyFilePath();
    node_fs_1.default.mkdirSync(node_path_1.default.dirname(target), { recursive: true });
    const tmp = node_path_1.default.join(node_path_1.default.dirname(target), `key.${process.pid}.${Date.now()}`);
    const fd = node_fs_1.default.openSync(tmp, "w", 0o600);
    try {
        node_fs_1.default.writeSync(fd, `${key.trim()}\n`, 0, "utf8");
    }
    finally {
        node_fs_1.default.closeSync(fd);
    }
    try {
        node_fs_1.default.chmodSync(tmp, 0o600);
    }
    catch {
        // Ignore on filesystems that do not support POSIX chmod.
    }
    node_fs_1.default.renameSync(tmp, target);
    return target;
}
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Run the RFC 8628 device authorization flow and return the issued Suprsonic API key. */
async function signIn(program, say, options = {}) {
    const baseUrl = (options.baseUrl ?? exports.DEFAULT_BASE_URL).replace(/\/$/, "");
    const fetchImpl = options.fetchImpl ?? globalThis.fetch;
    const sleep = options.sleep ?? defaultSleep;
    let startResp;
    let asked;
    try {
        startResp = await fetchImpl(`${baseUrl}/v1/oauth/device`, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": CLI_USER_AGENT,
            },
            body: new URLSearchParams({ client_id: program }).toString(),
        });
        asked = (await startResp.json());
    }
    catch (err) {
        throw new SignInError(`Suprsonic could not be reached: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (startResp.status !== 200) {
        throw new SignInError(String(asked?.error_description || `Suprsonic answered HTTP ${startResp.status}`));
    }
    const expiresIn = Number(asked.expires_in) || 600;
    say(`Open this link on any device and allow it:\n\n  ${asked.verification_uri_complete}\n\n` +
        `It shows the code ${asked.user_code}. A new account gets 25 free credits, no card.\n` +
        `Waiting for you, ${Math.max(1, Math.floor(expiresIn / 60))} minutes at most.`);
    let pauseMs = (Number(asked.interval) || 5) * 1000;
    const deadline = Date.now() + expiresIn * 1000;
    while (Date.now() < deadline) {
        await sleep(pauseMs);
        let answer;
        try {
            const pollResp = await fetchImpl(String(asked.token_endpoint), {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    "User-Agent": CLI_USER_AGENT,
                },
                body: new URLSearchParams({
                    grant_type: exports.DEVICE_GRANT_TYPE,
                    device_code: String(asked.device_code),
                }).toString(),
            });
            answer = (await pollResp.json());
        }
        catch {
            continue;
        }
        if (answer?.access_token) {
            return String(answer.access_token);
        }
        if (answer?.error === "slow_down") {
            pauseMs += 5000;
        }
        else if (answer?.error === "access_denied" ||
            answer?.error === "expired_token" ||
            answer?.error === "invalid_grant") {
            throw new SignInError(String(answer.error_description || answer.error));
        }
    }
    throw new SignInError("Nobody allowed it in time. Run `npx suprsonic login` again for a new link.");
}
async function fetchAccount(key, baseUrl, fetchImpl) {
    try {
        const resp = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/v1/account`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${key}`,
                "User-Agent": CLI_USER_AGENT,
            },
        });
        if (resp.status !== 200)
            return null;
        const body = (await resp.json());
        if (body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)) {
            return body.data;
        }
        return body;
    }
    catch {
        return null;
    }
}
async function fetchUsage(key, baseUrl, days, fetchImpl) {
    try {
        const resp = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/v1/usage?days=${days}&limit=10`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${key}`,
                "User-Agent": CLI_USER_AGENT,
            },
        });
        if (resp.status !== 200) {
            let message;
            try {
                const body = (await resp.json());
                const raw = body?.error?.message ?? body?.error?.title ?? body?.detail;
                if (typeof raw === "string" && raw.trim())
                    message = raw.trim();
            }
            catch {
                // Ignore non-JSON error body
            }
            return { ok: false, status: resp.status, message };
        }
        const body = (await resp.json());
        const data = body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)
            ? body.data
            : body;
        return { ok: true, data };
    }
    catch {
        return { ok: false, status: 0 };
    }
}
async function resendConfirmation(key, baseUrl, fetchImpl) {
    try {
        const resp = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/v1/account/resend-confirmation`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${key}`,
                "User-Agent": CLI_USER_AGENT,
            },
        });
        if (resp.status !== 200)
            return null;
        const body = (await resp.json());
        if (body && typeof body.data === "object" && body.data !== null && !Array.isArray(body.data)) {
            return body.data;
        }
        return body;
    }
    catch {
        return null;
    }
}
function formatAccountLine(info) {
    const parts = [];
    if (info.email)
        parts.push(String(info.email));
    if (info.plan)
        parts.push(String(info.plan));
    if (typeof info.credits === "number")
        parts.push(`${info.credits} credits`);
    if (typeof info.balance_usd === "number" && info.balance_usd > 0) {
        parts.push(`$${info.balance_usd.toFixed(2)} balance`);
    }
    return parts.join(", ");
}
function printAccountDetails(info, say) {
    const wc = info.welcome_credits;
    if (wc && typeof wc === "object") {
        if (wc.status === "confirm_email") {
            const target = wc.email ? ` (${wc.email})` : "";
            say(`Action needed: confirm your email${target} to unlock ${wc.credits ?? 25} free credits: ${wc.action_url || "https://suprsonic.ai/app/api"}`);
            say("Need a fresh email? Run `npx suprsonic resend`.");
        }
        else if (wc.status === "held") {
            say(`Email confirmed. Your ${wc.credits ?? 25} free credits unlock tomorrow (UTC) when today's daily limit resets.`);
        }
    }
    const proof = info.billing_proof;
    if (proof && typeof proof === "object") {
        const ok = Number(proof.calls_succeeded ?? 0);
        const fail = Number(proof.calls_failed ?? 0);
        const charged = Number(proof.credits_charged ?? 0);
        const failCharged = Number(proof.failed_credits_charged ?? 0);
        const days = Number(proof.window_days ?? 30);
        say(`Last ${days}d billing proof: ${ok} succeeded (${charged} cr), ${fail} failed (${failCharged} cr charged). Audit free: npx suprsonic usage`);
    }
    if (wc && typeof wc === "object" && (wc.status === "confirm_email" || wc.status === "held")) {
        return;
    }
    if (typeof info.topup_url === "string" && info.topup_url) {
        const offer = info.topup_offer;
        const label = offer && typeof offer.price_usd === "number" && typeof offer.credits === "number"
            ? `Add ${offer.credits} prepaid credits ($${offer.price_usd} once, 1-click checkout)`
            : "Add prepaid credits (1-click checkout)";
        say(`${label}: ${info.topup_url}`);
        return;
    }
    if (typeof info.credits === "number" && info.credits < 25) {
        say(`Add 500 prepaid credits ($9 once): ${STARTER_PACK_URL}`);
        say(`Or start a free 7-day Pro trial (300 credits): ${PRO_TRIAL_URL}`);
    }
}
function printHelp(say) {
    say([
        `suprsonic ${CLI_VERSION} - connect this machine to Suprsonic (25 free credits, no card)`,
        "",
        "Usage:",
        "  npx suprsonic test-video [--output sample.mp4]   Run local simulated MP4 job (0 credits, no key)",
        "  npx suprsonic test-video --check --url <url>     Validate request & quote cost online (0 credits)",
        "  npx suprsonic test-video --live --url <url> --max-credits <n> --start-key <id> --output <file>",
        "  npx suprsonic serve [--port 8765] [--scenario done|video_private|insufficient_credits]",
        "  npx suprsonic validate <capability> '<json>' [--max-credits <n>] [--max-cost-usd <n>]",
        "  npx suprsonic login [--name <label>] [--force]   Sign in via browser link and save key",
        "  npx suprsonic status                             Show active account, plan, billing proof, and credits",
        "  npx suprsonic topup [pack] [--open]  Review a prepaid pack, balance or trial in Stripe",
        "  npx suprsonic usage [--days 7]                   Audit delivered calls vs charges (0 credits; up to 30d on Max)",
        "  npx suprsonic resend                             Resend the email confirmation link for 25 free credits",
        "  npx suprsonic logout                             Remove the saved key on this machine",
        "  npx suprsonic --version                          Show version",
        "",
        `Saved key path: ${keyFilePath()}`,
        "Docs: https://suprsonic.ai/cli",
    ].join("\n"));
}
/** Run the `suprsonic` CLI (`login`, `status`, `logout`). Returns exit code. */
async function runCli(argv, options = {}) {
    const say = options.say ?? ((m) => console.log(m));
    const err = options.err ?? ((m) => console.error(m));
    const baseUrl = (options.baseUrl ?? exports.DEFAULT_BASE_URL).replace(/\/$/, "");
    const fetchImpl = options.fetchImpl ?? globalThis.fetch;
    const cmd = argv[0];
    if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
        printHelp(say);
        return 0;
    }
    if (cmd === "-v" || cmd === "--version" || cmd === "version") {
        say(`suprsonic ${CLI_VERSION}`);
        return 0;
    }
    if (cmd === "logout") {
        const target = keyFilePath();
        if (node_fs_1.default.existsSync(target)) {
            node_fs_1.default.unlinkSync(target);
            say(`Removed saved key at ${target}`);
        }
        else {
            say("No saved Suprsonic key on this machine.");
        }
        return 0;
    }
    if (cmd === "status") {
        const envKey = (process.env.SUPRSONIC_API_KEY || "").trim();
        const diskKey = savedKey();
        const activeKey = envKey || diskKey;
        if (!activeKey) {
            say("Not signed in. Run `npx suprsonic login` (25 free credits, no card).");
            return 1;
        }
        const source = envKey ? "SUPRSONIC_API_KEY" : keyFilePath();
        const info = await fetchAccount(activeKey, baseUrl, fetchImpl);
        if (!info) {
            err(`Key from ${source} was refused by Suprsonic. Run \`npx suprsonic login --force\` for a fresh key.`);
            return 1;
        }
        say(`Signed in (${source}): ${formatAccountLine(info)}`);
        printAccountDetails(info, say);
        return 0;
    }
    if (cmd === "topup" || cmd === "buy") {
        const envKey = (process.env.SUPRSONIC_API_KEY || "").trim();
        const diskKey = savedKey();
        const activeKey = envKey || diskKey;
        if (!activeKey) {
            say("Not signed in. Run `npx suprsonic login` (25 free credits, no card).");
            return 1;
        }
        return (0, topup_js_1.runTopup)(argv.slice(1), {
            key: activeKey, baseUrl, fetchImpl, say, err,
            command: "npx suprsonic", source: "cli-topup", userAgent: CLI_USER_AGENT,
        });
    }
    if (cmd === "usage") {
        const envKey = (process.env.SUPRSONIC_API_KEY || "").trim();
        const diskKey = savedKey();
        const activeKey = envKey || diskKey;
        if (!activeKey) {
            say("Not signed in. Run `npx suprsonic login` (25 free credits, no card).");
            return 1;
        }
        let days = 7;
        for (let i = 1; i < argv.length; i++) {
            const arg = argv[i];
            if (arg === "--days" && argv[i + 1]) {
                const parsed = Number(argv[++i]);
                if (Number.isInteger(parsed) && parsed > 0 && parsed <= 90)
                    days = parsed;
            }
            else if (arg.startsWith("--days=")) {
                const parsed = Number(arg.slice("--days=".length));
                if (Number.isInteger(parsed) && parsed > 0 && parsed <= 90)
                    days = parsed;
            }
        }
        const fetched = await fetchUsage(activeKey, baseUrl, days, fetchImpl);
        if (!fetched.ok) {
            if (fetched.status === 403) {
                const reason = fetched.message || "Extended API history requires Max.";
                err(`${reason} Pass --days 7 (included on all plans).`);
            }
            else {
                err("Could not read usage ledger from Suprsonic. Run `npx suprsonic status` to verify your key.");
            }
            return 1;
        }
        const report = fetched.data;
        const summary = report.summary ?? {};
        const bal = report.balance ?? {};
        const totalCalls = Number(summary.calls_total ?? summary.total_calls ?? 0);
        const failedCalls = Number(summary.calls_failed ?? summary.failed_calls ?? 0);
        const succeededCalls = Number(summary.calls_succeeded ?? Math.max(totalCalls - failedCalls, 0));
        const creditsCharged = Number(summary.api_calls_credits ?? summary.credits_charged ?? summary.net_credits_charged ?? 0);
        const usdCharged = Number(summary.api_calls_usd ?? 0);
        const failedCharged = Number(summary.failed_credits_charged ?? 0);
        const usdSpentPart = usdCharged > 0 ? `, $${usdCharged.toFixed(4)} USD` : "";
        say(`Usage ledger (last ${days}d, 0 credits to check):`);
        say(`  Succeeded: ${succeededCalls} calls (${creditsCharged} credits charged${usdSpentPart})`);
        say(`  Failed:    ${failedCalls} calls (${failedCharged} credits charged, billed only on success)`);
        if (typeof bal.credits === "number") {
            const usdPart = typeof bal.balance_usd === "number" && bal.balance_usd > 0 ? `, $${bal.balance_usd.toFixed(2)} USD balance` : "";
            say(`  Balance:   ${bal.credits} credits${usdPart}`);
        }
        return 0;
    }
    if (cmd === "resend") {
        const envKey = (process.env.SUPRSONIC_API_KEY || "").trim();
        const diskKey = savedKey();
        const activeKey = envKey || diskKey;
        if (!activeKey) {
            say("Not signed in. Run `npx suprsonic login` (25 free credits, no card).");
            return 1;
        }
        const res = await resendConfirmation(activeKey, baseUrl, fetchImpl);
        if (!res) {
            err("Could not resend the confirmation email right now. Try `npx suprsonic status` or open https://suprsonic.ai/app/api.");
            return 1;
        }
        const target = res.email ? ` (${res.email})` : "";
        if (res.result === "sent") {
            say(`Confirmation link sent to your email${target}. Open it to unlock ${res.credits ?? 25} free credits.`);
            return 0;
        }
        if (res.result === "too_soon") {
            say(`A confirmation link was sent a few minutes ago${target}. Check your inbox and spam folder.`);
            return 0;
        }
        if (res.result === "not_needed") {
            say("No email confirmation is pending on this account. Run `npx suprsonic status` to check your balance.");
            return 0;
        }
        err("The confirmation link could not be sent right now. Try again in a minute or open https://suprsonic.ai/app/api.");
        return 1;
    }
    if (cmd === "login") {
        let name = "suprsonic-js";
        let force = false;
        for (let i = 1; i < argv.length; i++) {
            const arg = argv[i];
            if (arg === "--force" || arg === "-f") {
                force = true;
            }
            else if (arg === "--name" && argv[i + 1]) {
                name = argv[++i];
            }
            else if (arg.startsWith("--name=")) {
                name = arg.slice("--name=".length) || name;
            }
        }
        const existing = savedKey();
        if (existing && !force) {
            const info = await fetchAccount(existing, baseUrl, fetchImpl);
            if (info) {
                say(`Already signed in (${keyFilePath()}): ${formatAccountLine(info)}`);
                say("Run `npx suprsonic login --force` to switch accounts.");
                return 0;
            }
        }
        try {
            const key = await signIn(name, say, { baseUrl, fetchImpl, sleep: options.sleep });
            const savedPath = saveKey(key);
            const info = await fetchAccount(key, baseUrl, fetchImpl);
            if (info) {
                say(`\nSigned in: ${formatAccountLine(info)}`);
                printAccountDetails(info, say);
            }
            say(`Saved key to ${savedPath} (permissions 0600).`);
            say("Suprsonic SDKs, MCP server, and agent tools on this machine will use it automatically.");
            return 0;
        }
        catch (e) {
            err(e instanceof Error ? e.message : String(e));
            return 1;
        }
    }
    if (cmd === "serve" || cmd === "test-video" || cmd === "validate") {
        const testing = await Promise.resolve().then(() => __importStar(require("./testing.js")));
        if (cmd === "serve") {
            return testing.runServeCommand(argv.slice(1), { say, err });
        }
        if (cmd === "test-video") {
            return testing.runTestVideoCommand(argv.slice(1), { say, err, baseUrl });
        }
        return testing.runValidateCommand(argv.slice(1), { say, err, baseUrl });
    }
    err(`Unknown command: ${cmd}`);
    printHelp(err);
    return 2;
}
