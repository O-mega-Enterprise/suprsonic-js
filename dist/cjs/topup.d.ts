interface TopupOptions {
    key: string;
    baseUrl: string;
    command: string;
    source: string;
    userAgent: string;
    say: (line: string) => void;
    err: (line: string) => void;
    fetchImpl: typeof fetch;
}
export declare function runTopup(args: string[], options: TopupOptions): Promise<number>;
export {};
