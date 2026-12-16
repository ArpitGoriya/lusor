import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import type { StructuredNode } from "@lusor/format";
import type { MobileSession } from "./session.js";

export function createRedaction(mobile: MobileSession) {
  const {
    typedSecretValues, console, egress,
  } = mobile;

  const unresolvedTypedSecretIds = new Set<string>();
  const UNCONFIRMED_SAVE_ID = "unconfirmed-save";
  const ambiguousSaveMarkers = new Map<string, string>();
  const unresolvedAmbiguousMarkers = new Set<string>();
  const journaledSecretRevisions = new Map<string, Array<string | null>>();
  const staleTypedSecretIds = new Set<string>();
  function acceptRebuiltSecret(secretId: string, res: { value: string; revision?: string }) {
    typedSecretValues.set(res.value, secretId);
    const journaled = journaledSecretRevisions.get(secretId) ?? [null];
    const current = res.revision ?? null;
    if (current === null || journaled.some((revision) => revision !== current)) {
      staleTypedSecretIds.add(secretId);
    }
  }
  async function resolveForScrubRebuild(secretId: string) {
    if (!mobile.vault) return null;
    return mobile.vault.resolve(secretId, { redactionRebuild: true });
  }
  async function ensureScrubRegistryComplete(): Promise<string | null> {
    if (unresolvedTypedSecretIds.size > 0 && mobile.vault) {
      for (const secretId of [...unresolvedTypedSecretIds]) {
        const res = await resolveForScrubRebuild(secretId);
        if (res?.ok) {
          acceptRebuiltSecret(secretId, res);
          unresolvedTypedSecretIds.delete(secretId);
        }
      }
    }
    if (staleTypedSecretIds.size > 0) {
      return (
        `UI capture blocked for the rest of this session (fail-closed): ` +
        `${[...staleTypedSecretIds].sort().join(", ")} changed in the vault after it was typed in this session, ` +
        `or its revision is unknown, so the earlier value may still be on screen and cannot be scrubbed. ` +
        `Captures that return screen text stay blocked; call request_human() and report this.`
      );
    }
    if (unresolvedAmbiguousMarkers.size > 0) {
      return (
        `UI capture blocked (fail-closed): a save_secret before the restart had an UNKNOWN outcome, so the value ` +
        `may still be on the screen and can no longer be scrubbed. Do not read the screen; call request_human() ` +
        `so a person checks the Vault and the screen.`
      );
    }
    if (unresolvedTypedSecretIds.size === 0) return null;
    return (
      `UI capture blocked (fail-closed): the capture-scrub registry is incomplete — ` +
      `${unresolvedTypedSecretIds.size} previously-typed credential id(s) no longer resolve from the vault ` +
      `(rotated/deleted, vault unavailable, or the credential is bound to an app that is not in the ` +
      `foreground), so captures cannot be guaranteed plaintext-free. ` +
      `Captures resume automatically once resolution succeeds; opening the app the credential belongs to ` +
      `is the fix for the binding case. If this persists, call request_human().`
    );
  }
  async function rebuildScrubRegistryFromJournal(
    entries: ReadonlyArray<SessionEntry>,
  ): Promise<number> {
    const journaledIds = new Set<string>();
    const ambiguous = new Set<string>();
    const clearedAmbiguous = new Set<string>();
    for (const entry of entries) {
      if (entry.type !== "custom") continue;
      const marker = (entry.data as { marker?: unknown } | undefined)?.marker;
      if (typeof marker !== "string" || marker.length === 0) continue;
      if (entry.customType === "mobile-use-secret-ambiguous") ambiguous.add(marker);
      else if (entry.customType === "mobile-use-secret-ambiguous-cleared") clearedAmbiguous.add(marker);
    }
    for (const marker of ambiguous) if (!clearedAmbiguous.has(marker)) unresolvedAmbiguousMarkers.add(marker);
    for (const entry of entries) {
      if (entry.type === "custom" && entry.customType === "mobile-use-secret-typed") {
        const data = entry.data as { secret_id?: string; revision?: unknown } | undefined;
        if (typeof data?.secret_id === "string" && data.secret_id.length > 0) {
          journaledIds.add(data.secret_id);
          const revision =
            typeof data.revision === "string" && data.revision.length > 0 ? data.revision : null;
          const revisions = journaledSecretRevisions.get(data.secret_id) ?? [];
          if (!revisions.includes(revision)) revisions.push(revision);
          journaledSecretRevisions.set(data.secret_id, revisions);
        }
      }
    }
    if (journaledIds.size === 0) return 0;
    const registeredIds = new Set(typedSecretValues.values());
    for (const secretId of journaledIds) {
      if (
        registeredIds.has(secretId) ||
        unresolvedTypedSecretIds.has(secretId) ||
        staleTypedSecretIds.has(secretId)
      ) continue;
      const res = await resolveForScrubRebuild(secretId);
      if (res?.ok) {
        acceptRebuiltSecret(secretId, res);
      } else {
        unresolvedTypedSecretIds.add(secretId);
      }
    }
    console.info(
      `[mobile-use] capture-scrub registry rebuilt — ${typedSecretValues.size} value(s) from ${journaledIds.size} journaled id(s); ${unresolvedTypedSecretIds.size} unresolved (captures fail closed while > 0); ${staleTypedSecretIds.size} changed since typed (captures fail closed for the session)`,
    );
    return journaledIds.size;
  }
  function redactSecretsFromString(s: string): string {
    if (typedSecretValues.size === 0 || !s) return s;
    const entries = [...typedSecretValues.entries()].sort(
      (a, b) => b[0].length - a[0].length,
    );
    let out = s;
    for (let pass = 0; pass < 10; pass++) {
      let replaced = false;
      for (const [value, secretId] of entries) {
        if (value.length > 0 && out.includes(value)) {
          out = out.split(value).join(`[REDACTED:${secretId}]`);
          replaced = true;
        }
      }
      if (!replaced) break;
    }
    return out;
  }
  function redactSecretsFromNodes(nodes: StructuredNode[]): StructuredNode[] {
    if (typedSecretValues.size === 0) return nodes;
    return nodes.map((n) => ({
      ...n,
      text: typeof n.text === "string" ? egress.scrub(n.text) : n.text,
      content_desc:
        typeof n.content_desc === "string"
          ? egress.scrub(n.content_desc)
          : n.content_desc,
    }));
  }

  return {
    rebuildScrubRegistryFromJournal, redactSecretsFromString, ensureScrubRegistryComplete,
    redactSecretsFromNodes, ambiguousSaveMarkers, UNCONFIRMED_SAVE_ID,
  };
}
