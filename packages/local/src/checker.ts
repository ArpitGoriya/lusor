export class JevError extends Error {}

/** A screenshot sent to the checker: base64 bytes and their MIME type. */
export interface JevImage { data: string; mimeType: string }

export type JevQuestion =
  | { type: "noul"; instructions: string }
  | { type: "choice"; instructions: string; criteria: Record<string, string | null> }
  | { type: "box"; instructions: string };

export interface JevText { kind: "text"; state: string | Record<string, unknown> }
export const isJevText = (x: unknown): x is JevText => !!x && typeof x === "object" && !Array.isArray(x) && (x as { kind?: unknown }).kind === "text";

export interface JevAnswer {
  noul?: number;
  choice?: string;
  confidence?: number;
  probabilities?: Record<string, number>;
  box?: { left?: number; right?: number; top?: number; bottom?: number };
}
