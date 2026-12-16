import { createHmac } from "node:crypto";

export interface RawScreen {
  app: string;
  platform: "android" | "ios";
  heading: string;
  layout: string;
}

export interface ScreenIdentity {
  id: string;
  app: string;
  title: string;
  platform: "android" | "ios";
}

const TITLE_CHARS = 80;

export function screenText(heading: string, project: (text: string) => string): { full: string; title: string } {
  const full = project(heading).replace(/\s+/g, " ").trim().toLowerCase();
  const title = full.length > TITLE_CHARS ? `${full.slice(0, TITLE_CHARS - 1)}…` : full;
  return { full, title };
}

export function screenIdentity(raw: RawScreen, project: (text: string) => string, key: Uint8Array): ScreenIdentity {
  const { full, title } = screenText(raw.heading, project);
  const id = `s${createHmac("sha256", key).update(JSON.stringify([raw.app, full, raw.layout])).digest("hex").slice(0, 12)}`;
  return { id, app: raw.app, title, platform: raw.platform };
}
