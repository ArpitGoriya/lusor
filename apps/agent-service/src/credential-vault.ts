/**
 * The secret store behind the `type_secret` tool. The agent names a credential only by `secret_id` (`<item_slug>.<field>`, or
 * `session.<name>` for a secret the user enters during the run); the vault resolves the value inside the harness and it is written
 * straight to the device. A resolved value never reaches tool content or details, events, logs or the model, and a `resolve()`
 * error never echoes a response body.
 */
import * as fs from "node:fs";
import { parse as parseYaml } from "yaml";

export type VaultResolution =
  | {
      ok: true;
      value: string;
      revision?: string;
    }
  | {
      ok: false;
      error: string;
      available?: string[];
      allowedPackages?: string[];
    };

export interface VaultResolveContext {
  foregroundPackage?: string | null;
  probeForegroundPackage?: () => Promise<string | null>;
  /**
   * A resolve that only rebuilds the capture-scrub registry after a restart, for a value this session already typed. It is
   * exempt from app-package binding, since the device may have left the bound app.
   */
  redactionRebuild?: boolean;
}

export interface CredentialVault {
  requiresForegroundPackage(secretId: string): boolean;
  list(): string[];
  resolve(secretId: string, ctx?: VaultResolveContext): Promise<VaultResolution>;
  save?(args: { name: string; field: string; value: string }): Promise<VaultSaveResult>;
}

export type VaultSaveResult =
  | { ok: true; action: "created" | "updated"; slug: string; field: string }
  | {
      ok: false;
      error: "user_item" | "unknown_session" | "invalid" | "failed" | "unknown_outcome";
    };


export class DictVault implements CredentialVault {
  private readonly entries: Map<string, string>;
  private readonly revision: string | undefined;

  constructor(entries: Record<string, string>, revision?: string) {
    this.entries = new Map(Object.entries(entries));
    this.revision = revision;
  }

  requiresForegroundPackage(_secretId: string): boolean {
    return false;
  }

  list(): string[] {
    return [...this.entries.keys()];
  }

  async resolve(
    secretId: string,
    _ctx?: VaultResolveContext,
  ): Promise<VaultResolution> {
    const value = this.entries.get(secretId);
    if (value === undefined) {
      return { ok: false, error: "unknown_secret", available: this.list() };
    }
    return this.revision === undefined
      ? { ok: true, value }
      : { ok: true, value, revision: this.revision };
  }
}


export function loadFileVault(filePath: string): DictVault | null {
  let raw: string;
  let revision: string | undefined;
  try {
    const before = fs.statSync(filePath);
    raw = fs.readFileSync(filePath, "utf-8");
    const after = fs.statSync(filePath);
    if (before.ino === after.ino && before.mtimeMs === after.mtimeMs && before.size === after.size) {
      revision = `file:${after.ino}:${after.mtimeMs}`;
    }
  } catch (e) {
    console.warn(
      `[credential-vault] failed to read credentials file '${filePath}':`,
      e instanceof Error ? e.message : e,
    );
    return null;
  }
  let parsed: unknown;
  try {
    parsed = parseYaml(raw);
  } catch (e) {
    console.warn(
      `[credential-vault] failed to parse credentials file '${filePath}' (${
        e instanceof Error ? e.name : "parse error"
      }) — ignoring`,
    );
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    console.warn(
      `[credential-vault] credentials file '${filePath}' is not a mapping — ignoring`,
    );
    return null;
  }
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      for (const [field, fieldValue] of Object.entries(value as Record<string, unknown>)) {
        if (typeof fieldValue === "string" || typeof fieldValue === "number" || typeof fieldValue === "boolean") {
          entries[`${key}.${field}`] = String(fieldValue);
        } else {
          console.warn(
            `[credential-vault] skipping non-scalar credentials entry '${key}.${field}' in '${filePath}'`,
          );
        }
      }
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      entries[key] = String(value);
    } else {
      console.warn(
        `[credential-vault] skipping non-scalar credentials entry '${key}' in '${filePath}'`,
      );
    }
  }
  return new DictVault(entries, revision);
}

/** What a vault factory receives for one run. */
export interface VaultBinding {
  apiBaseUrl: string;
  internalApiToken: string;
  sessionId: string;
}

/**
 * Opens a run's vault, or answers null when the run has none. Called once for each run
 * without a credentials file. A vault it opens also resolves the `session.<name>` secrets
 * a user enters through `request_secret`.
 */
export type VaultFactory = (binding: VaultBinding) => Promise<CredentialVault | null>;

let factory: VaultFactory | null = null;

/** With none registered, a run without a credentials file has no vault. */
export function registerVaultFactory(next: VaultFactory | null): void {
  factory = next;
}

export function vaultFactory(): VaultFactory | null {
  return factory;
}
