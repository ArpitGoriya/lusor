import type { JevImage } from "@lusor/local/checker";
import type { JudgeUsageSink } from "@lusor/local/judge";

export interface NamedIcon { label: string; x: number; y: number }

export interface IconCache {
  lookup(scope: string, hash: string): Promise<string | null>;
  put(scope: string, hash: string, label: string): Promise<void>;
}

export interface IconNameRequest {
  signal?: AbortSignal;
  onUsage: JudgeUsageSink | null;
  logFields?: Record<string, unknown>;
  fetch?: typeof globalThis.fetch;
}

/** Names the icons on a screen picture, with a cache of names already given. */
export interface IconNamer {
  /** Why icons cannot be named, or null when they can. */
  configProblem(): string | null;
  nameIcons(image: JevImage, opts: IconNameRequest): Promise<NamedIcon[]>;
  createCache(): IconCache;
}

let namer: IconNamer | null = null;

/** With none registered, no icon is named and no name is cached. */
export function registerIconNamer(next: IconNamer): void {
  namer = next;
}

export function iconNamerConfigProblem(): string | null {
  return namer ? namer.configProblem() : "icon naming is not available in this build";
}

export function nameIcons(image: JevImage, opts: IconNameRequest): Promise<NamedIcon[]> {
  if (!namer) return Promise.reject(new Error(`the icon namer is not configured (${iconNamerConfigProblem()})`));
  return namer.nameIcons(image, opts);
}

const NO_ICON_CACHE: IconCache = { lookup: async () => null, put: async () => {} };

export function createIconCache(): IconCache {
  return namer ? namer.createCache() : NO_ICON_CACHE;
}
