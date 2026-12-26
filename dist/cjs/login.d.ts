/**
 * `npx suprsonic login`: connect this machine to a Suprsonic account with nothing to copy.
 *
 * Shows one link (RFC 8628 device authorization). Once approved in a browser, saves the API key
 * to `~/.config/suprsonic/key` (mode 0600), shared with `uvx suprsonic login`, `suprsonic-mcp`,
 * `suprsonic-ai-sdk`, and the Suprsonic VS Code, Raycast, Alfred, and Obsidian tools.
 */
export declare const DEFAULT_BASE_URL = "https://suprsonic.ai";
export declare const DEVICE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";
export declare class SignInError extends Error {
    constructor(message: string);
}
/** Where the machine's saved Suprsonic API key lives (`$XDG_CONFIG_HOME/suprsonic/key` or `~/.config/suprsonic/key`). */
export declare function keyFilePath(): string;
/** Read the saved Suprsonic API key from disk, or return an empty string if none is present. */
export declare function savedKey(): string;
/** Atomically save the API key to `~/.config/suprsonic/key` with `0600` permissions. */
export declare function saveKey(key: string): string;
export interface SignInOptions {
    baseUrl?: string;
    fetchImpl?: typeof globalThis.fetch;
    sleep?: (ms: number) => Promise<void>;
}
/** Run the RFC 8628 device authorization flow and return the issued Suprsonic API key. */
export declare function signIn(program: string, say: (message: string) => void, options?: SignInOptions): Promise<string>;
export interface CliOptions {
    say?: (msg: string) => void;
    err?: (msg: string) => void;
    baseUrl?: string;
    fetchImpl?: typeof globalThis.fetch;
    sleep?: (ms: number) => Promise<void>;
}
/** Run the `suprsonic` CLI (`login`, `status`, `logout`). Returns exit code. */
export declare function runCli(argv: string[], options?: CliOptions): Promise<number>;
