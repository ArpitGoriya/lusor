import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { connect, createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import type { InteractCodeRunnerOpener } from "../interact-code.js";
import { serveRunner } from "./runner.js";

export interface LocalCodeRunner {
  open: InteractCodeRunnerOpener;
  close(): Promise<void>;
}

export async function startLocalCodeRunner(): Promise<LocalCodeRunner> {
  const dir = process.platform === "win32" ? null : await mkdtemp(join(tmpdir(), "lusor-code-"));
  const path = dir ? join(dir, "run.sock") : `\\\\.\\pipe\\lusor-code-${randomUUID()}`;
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    // Node's socket iterator rejects with ERR_STREAM_PREMATURE_CLOSE when the host hangs up after a script; a closed socket ends the input instead.
    const input = new PassThrough();
    socket.on("data", (chunk) => input.write(chunk));
    socket.on("error", () => socket.destroy());
    socket.on("close", () => {
      sockets.delete(socket);
      input.end();
    });
    void serveRunner(input, socket).catch(() => undefined).finally(() => socket.end());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(path, () => resolve());
  });
  return {
    open: () => connect({ path }),
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (dir) await rm(dir, { recursive: true, force: true });
    },
  };
}
