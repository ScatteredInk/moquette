#!/usr/bin/env node
// cover-composer: compose looks and draw them into your layouts from the command line. See `cover-composer --help`.
import { main } from '../cli/main.js';

process.exitCode = await main(process.argv.slice(2), { stdout: process.stdout, stderr: process.stderr, stdin: process.stdin, cwd: process.cwd() });
