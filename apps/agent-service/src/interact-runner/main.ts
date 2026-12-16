import { serveRunner } from "./runner.js";

await serveRunner(process.stdin as AsyncIterable<Buffer>, process.stdout);
process.exit(0);
