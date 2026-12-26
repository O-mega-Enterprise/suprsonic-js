#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const login_js_1 = require("./login.js");
(0, login_js_1.runCli)(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
}, (err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
});
