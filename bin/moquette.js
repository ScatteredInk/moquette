#!/usr/bin/env node
// moquette: compose designs and draw them into your layouts from the command line. See `moquette --help`.
import { main } from '../cli/main.js';

process.exitCode = await main(process.argv.slice(2), { stdout: process.stdout, stderr: process.stderr, stdin: process.stdin, cwd: process.cwd() });
