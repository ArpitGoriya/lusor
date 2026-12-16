import { APP_NAMES } from "@lusor/format";
import {
  appMapLabel, mergeMapGraphs, resolveMapRoute, type AppMapGraph, type AppMapPayload, type AppMapRecorder,
} from "@lusor/local/app-map";
import { screenText, type RawScreen } from "@lusor/local/screen-identity";
import { pageHeading, type ScrapeScreen } from "./scrape.js";

/**
 * Records a scrape's or a crawl's walk into the session's app map: each screen it reaches, and the named tap that reached it as a
 * `step` edge from the screen it was tapped on. `from` defaults to the screen the walk reached last.
 */
export function walkMap(map: AppMapRecorder, app: string, platform: "android" | "ios", project: (text: string) => string) {
  let last: RawScreen | null = null;
  return {
    reached(screen: ScrapeScreen, step: string | null, from: RawScreen | null = last): void {
      const kinds = new Map<string, number>();
      for (const e of screen.els) kinds.set(e.type, (kinds.get(e.type) ?? 0) + 1);
      const raw: RawScreen = { app, platform, heading: screen.title.trim() || pageHeading(screen, platform)?.label.trim() || "",
        layout: JSON.stringify([app, [...kinds].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))]) };
      map.noteScreen(raw, "", project);
      if (step !== null) map.noteAction(from, { verb: "step", kind: "label", value: appMapLabel(project(step)) }, raw);
      last = raw;
    },
    last: (): RawScreen | null => last,
  };
}

/** Where a workspace's app map is kept: `read` returns what the workspace has recorded, `send` adds a session's recording. */
export interface AppMapStore {
  read(workspaceId: string, app: string, platform: "android" | "ios"): Promise<AppMapGraph>;
  send(opts: { workspaceId: string; controlUrl: string; payload: AppMapPayload }): Promise<boolean>;
}

const EMPTY_GRAPH: AppMapGraph = { screens: [], edges: [] };

let store: AppMapStore = { read: async () => EMPTY_GRAPH, send: async () => false };

export function registerAppMapStore(next: AppMapStore): void {
  store = next;
}

function lusorNames(app: string): string[] {
  const id = app.trim().toLowerCase();
  return Object.entries(APP_NAMES).filter(([, ids]) => ids.android.toLowerCase() === id || ids.ios.toLowerCase() === id).map(([name]) => name);
}

/**
 * The named steps the workspace's map and this session's recording know to `target`, from the live screen titled `title` or
 * from the app's first screen; null when neither knows one. A failed read is no route: the caller walks the live screen.
 */
export async function knownMapRoute(opts: {
  workspaceId: string;
  platform: "android" | "ios";
  recorder: AppMapRecorder;
  target: string;
  app: string;
  title: string;
  project: (text: string) => string;
}): Promise<string[] | null> {
  const persisted = await store.read(opts.workspaceId, opts.app, opts.platform);
  try {
    return resolveMapRoute(mergeMapGraphs(opts.recorder.snapshot(), persisted), { target: opts.project(opts.target), app: opts.app,
      title: screenText(opts.title, opts.project).title, appNames: lusorNames(opts.app) });
  } catch {
    return null;
  }
}

export async function sendAppMap(opts: { workspaceId: string; ingressUrl: string; payload: AppMapPayload | null }): Promise<boolean> {
  const { workspaceId, ingressUrl, payload } = opts;
  if (workspaceId === "" || payload === null) return false;
  return store.send({ workspaceId, controlUrl: ingressUrl, payload });
}
