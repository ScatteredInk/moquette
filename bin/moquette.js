#!/usr/bin/env node
// moquette: compose designs and draw them into your layouts from the command line. See `moquette --help`.
import { main } from "../cli/main.js";

// a reader that stops early (`moquette compose … | head -1`) closes the pipe: stop quietly, as other command-line tools do.
// The write fails with EPIPE, or on macOS sometimes with ENOTCONN when stdout is a socket, as another Node program's pipe is
process.stdout.on("error", (e) => {
  if (e.code === "EPIPE" || (e.code === "ENOTCONN" && e.syscall === "write"))
    process.exit(process.exitCode ?? 0);
  throw e;
});

process.exitCode = await main(process.argv.slice(2), {
  stdout: process.stdout,
  stderr: process.stderr,
  stdin: process.stdin,
  cwd: process.cwd(),
});
