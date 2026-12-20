import { Type, type Static, type TSchema } from "typebox";
import { Check } from "typebox/value";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readResponse<T extends TSchema>(schema: T, value: unknown, source: string): Static<T> {
  if (!Check(schema, value)) throw new Error(`${source} returned an unexpected result.`);
  return value;
}

const text = Type.Optional(Type.String());
const number = Type.Optional(Type.Number());
const texts = Type.Optional(Type.Array(Type.String()));
const nullableText = Type.Union([Type.String(), Type.Null()]);
const task = { status: Type.String(), error: Type.Optional(nullableText) };
const document = { markdown: text, screenshot: text, screenshots: texts, json: Type.Optional(Type.Unknown()) };

const LocalPhone = Type.Object({
  serial: Type.String({ minLength: 1 }), state: Type.String({ minLength: 1 }), platform: text, model: text, iosVersion: text, udid: text, wdaUrl: text,
});
export const LocalPhones = Type.Array(LocalPhone);
export const LocalRun = Type.Object({ id: text, status: text, data: Type.Optional(Type.Unknown()), error: task.error });
export const LocalStop = Type.Object({ id: Type.String(), status: Type.String(), sessionDurationMs: number });
export const LocalTurn = Type.Object({
  ...task,
  id: Type.String(),
  output: nullableText,
  outputKind: text,
  data: Type.Optional(Type.Object(document)),
  creditsUsed: number,
  recordingUrl: text,
});

export const LocalScrape = Type.Object({
  ...task,
  ...document,
  liveViewUrl: text,
  metadata: Type.Optional(Type.Object({
    scrapeId: text, url: text, title: text, screensRead: number, reachedEnd: Type.Optional(Type.Boolean()), unverified: texts, creditsUsed: number,
  })),
});

export const LocalCrawl = Type.Object({
  ...task,
  id: text,
  completed: Type.Number(),
  total: Type.Number(),
  creditsUsed: Type.Number(),
  liveViewUrl: text,
  stoppedAt: Type.Optional(Type.Object({ url: Type.String(), handle: text })),
  data: Type.Array(Type.Object({
    markdown: text,
    warning: text,
    metadata: Type.Object({
      url: Type.String(), title: text, depth: Type.Number(), screensRead: Type.Number(), reachedEnd: Type.Boolean(), handle: text,
    }),
  })),
});

const videoText = Type.Optional(nullableText);
export const SearchStatus = Type.Object({
  ...task,
  videos: Type.Optional(Type.Array(Type.Object({
    handle: videoText, caption: videoText, likes: videoText, comments: videoText, scenes: texts, answer: videoText,
  }))),
  warning: text,
  recordingUrl: text,
  liveViewUrl: text,
  metadata: Type.Optional(Type.Object({ creditsUsed: number })),
});
