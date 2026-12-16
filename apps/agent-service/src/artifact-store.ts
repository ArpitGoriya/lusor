import { constants } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { ownerDir, writeOwnerFile } from "@lusor/local/owner-files";

export type ArtifactKind = "screenshot" | "ui_state";

export interface ArtifactRequest {
  signal: AbortSignal;
  /** false: one attempt, for a caller with its own deadline or polling. */
  retry?: boolean;
}

export type ArtifactWrite = { ok: true } | { ok: false; status: number; detail: string };

export type ArtifactRead = { ok: true; data: Buffer; contentType: string | null } | { ok: false; status: number };

/**
 * Where runs keep their screenshots and screen trees, under keys `sessions/<session id>/…`. A write is `register`ed first:
 * a null receipt refuses it and nothing may be written. `complete` settles the receipt; `present` says whether its bytes
 * may be in the store. A read of a key not written yet answers status 404.
 */
export interface ArtifactStore {
  register(kind: ArtifactKind, sessionId: string, key: string, at: string): Promise<unknown | null>;
  put(key: string, body: Uint8Array<ArrayBuffer>, contentType: string, request: ArtifactRequest): Promise<ArtifactWrite>;
  complete(receipt: unknown, present: boolean): Promise<void>;
  get(key: string, request: ArtifactRequest): Promise<ArtifactRead>;
}

let store: ArtifactStore | null = null;

/** With no store registered, runs keep no screenshots or screen trees, and pictures stay inline. */
export function registerArtifactStore(next: ArtifactStore | null): void {
  store = next;
}

export function artifactStore(): ArtifactStore | null {
  return store;
}

const CONTENT_TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".json": "application/json" };

const errorCode = (error: unknown): string | undefined => (error as { code?: string }).code;

const within = (root: string, path: string): boolean => {
  const inside = relative(root, path);
  return inside === "" || (!inside.startsWith("..") && !isAbsolute(inside));
};

/**
 * Keeps each artifact as a file at `<dir>/<key>`. A key whose directory resolves outside `<dir>` through a link, or whose
 * file is itself a link, is refused for both reads and writes.
 */
export function directoryArtifactStore(dir: string): ArtifactStore {
  const root = resolve(dir);
  const fileOf = (key: string): string | null => {
    const file = resolve(root, key);
    return file !== root && within(root, file) ? file : null;
  };
  const outside = (key: string) => ({ ok: false as const, status: 400, detail: `${key} is outside the artifact directory` });
  return {
    register: async (_kind, _sessionId, key) => (fileOf(key) ? key : null),
    async put(key, body) {
      const file = fileOf(key);
      if (!file) return outside(key);
      try {
        await ownerDir(dirname(file), root);
        await writeOwnerFile(file, body);
      } catch (error) {
        if (errorCode(error) === "ELOOP") return outside(key);
        throw error;
      }
      return { ok: true };
    },
    complete: async () => {},
    async get(key) {
      const file = fileOf(key);
      if (!file) return { ok: false, status: 400 };
      let handle;
      try {
        if (!within(await realpath(root), await realpath(dirname(file)))) return { ok: false, status: 400 };
        handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      } catch (error) {
        if (errorCode(error) === "ENOENT") return { ok: false, status: 404 };
        if (errorCode(error) === "ELOOP") return { ok: false, status: 400 };
        throw error;
      }
      try {
        if (!(await handle.stat()).isFile()) return { ok: false, status: 400 };
        return { ok: true, data: await handle.readFile(), contentType: CONTENT_TYPES[extname(file).toLowerCase()] ?? null };
      } finally {
        await handle.close();
      }
    },
  };
}
