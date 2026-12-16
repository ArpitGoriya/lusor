import { createHash } from "node:crypto";
import { cut } from "./element-ids.js";
import { controlLabels } from "./rows.js";
import { screenText, type RawScreen } from "./screen-identity.js";

const APP_MAP_SCREENS_MAX = 300;
const APP_MAP_EDGES_MAX = 1000;
const APP_MAP_CONTROLS_MAX = 40;
const APP_MAP_LABEL_CHARS = 80;
const APP_MAP_KEY_CHARS = 32;

export type AppMapSelectorKind = "text" | "desc" | "res" | "describe" | "label" | "point";

interface AppMapScreen {
  key: string;
  app: string;
  title: string;
  layout: string;
  controls: string[];
}

interface AppMapAction {
  verb: string;
  kind: AppMapSelectorKind;
  value: string;
}

/** One route: from a screen, through an action, to another screen. `count` is the traversals in this session. */
interface AppMapEdge {
  from: string;
  /** The app the action ran in (the from screen's): a launch lands in another app but belongs to this one. */
  app: string;
  action: AppMapAction;
  to: string;
  count: number;
}

export interface AppMapPayload {
  session_id: string;
  platform: "android" | "ios";
  screens: AppMapScreen[];
  edges: AppMapEdge[];
}

/**
 * The verb an edge records, by tool name: what the tap meant, not which of the two platform tools served it. A tool that
 * is not here (a read, `done`, `chain`, `map_app`, a screenshot) is no edge of its own: a chain's steps record theirs
 * through `noteStep` (the verbs are the same names), and a walk that only reads moves no screen.
 */
const VERBS: Record<string, string> = {
  tap: "tap", tap_element: "tap",
  type: "type", type_secret: "type", set_value: "set",
  swipe: "swipe", key: "key", clear: "clear",
  back: "back", home: "home", recent: "recent",
  open_app: "open_app", start_app: "open_app",
  kill: "kill", stop_app: "kill",
  install_app: "install",
};

const APP_MAP_ROUTE_DEPTH_MAX = 8;

export interface AppMapGraph {
  screens: readonly Pick<AppMapScreen, "key" | "app" | "title">[];
  edges: readonly (Pick<AppMapEdge, "from" | "to" | "action"> & { count?: number })[];
}

interface AppMapRouteQuery {
  target: string;
  app: string;
  title?: string;
  appNames?: readonly string[];
  maxDepth?: number;
}

const ROUTE_VERBS = new Set(["tap", "step"]);
const NAMED_KINDS = new Set<AppMapSelectorKind>(["label", "text", "desc"]);
const BACK_NAMES = new Set(["navigate up", "back"]);

function mapName(value: string): string {
  return value.normalize("NFKC").replace(/[-_\s]+/gu, " ").trim().toLowerCase();
}

export function mergeMapGraphs(...graphs: readonly AppMapGraph[]): AppMapGraph {
  return { screens: graphs.flatMap((g) => g.screens), edges: graphs.flatMap((g) => g.edges) };
}

/**
 * The shortest chain of named steps that ends on a step named `target`, from the screen titled `title` when the map knows a
 * route from it, else from one of the app's first screens; null when the map knows none within `maxDepth` steps. Screens are
 * joined by app and title, so a walk's screens and a tree read's meet; back controls are never steps.
 */
export function resolveMapRoute(graph: AppMapGraph, query: AppMapRouteQuery): string[] | null {
  const target = mapName(query.target);
  const app = query.app.trim().toLowerCase();
  if (target === "" || app === "") return null;
  const depth = Math.min(Math.max(1, Math.floor(query.maxDepth ?? APP_MAP_ROUTE_DEPTH_MAX)), APP_MAP_ROUTE_DEPTH_MAX);
  const backs = new Set([...BACK_NAMES, mapName(app), mapName(app.split(".").at(-1) ?? ""), ...(query.appNames ?? []).map(mapName)]);
  const nodeOf = new Map<string, string>();
  for (const s of graph.screens) {
    if (s.app.trim().toLowerCase() !== app) continue;
    const title = mapName(s.title);
    nodeOf.set(s.key, title ? `t:${title}` : `k:${s.key}`);
  }
  type Step = { from: string; to: string; label: string; count: number };
  const steps = new Map<string, Step>();
  for (const e of graph.edges) {
    if (!ROUTE_VERBS.has(e.action.verb) || !NAMED_KINDS.has(e.action.kind)) continue;
    const label = e.action.value.trim();
    const name = mapName(label);
    if (name === "" || backs.has(name)) continue;
    const from = nodeOf.get(e.from);
    const to = nodeOf.get(e.to);
    if (!from || !to || from === to) continue;
    const id = JSON.stringify([from, name, to]);
    const seen = steps.get(id);
    if (seen) seen.count += e.count ?? 1;
    else steps.set(id, { from, to, label, count: e.count ?? 1 });
  }
  const ends = [...steps.values()].filter((s) => mapName(s.label) === target);
  if (ends.length === 0) return null;
  const out = new Map<string, Step[]>();
  const entered = new Set<string>();
  const ordered = [...steps.values()].sort((a, b) => b.count - a.count || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
  for (const s of ordered) {
    const list = out.get(s.from);
    if (list) list.push(s);
    else out.set(s.from, [s]);
    entered.add(s.to);
  }
  const shortest = (sources: readonly string[]): string[] | null => {
    const paths = new Map<string, string[]>(sources.map((k) => [k, []]));
    const queue = [...sources];
    while (queue.length > 0) {
      const at = queue.shift()!;
      const path = paths.get(at)!;
      if (path.length >= depth - 1) continue;
      for (const s of out.get(at) ?? []) {
        if (paths.has(s.to)) continue;
        paths.set(s.to, [...path, s.label]);
        queue.push(s.to);
      }
    }
    let best: string[] | null = null;
    for (const e of ends) {
      const path = paths.get(e.from);
      if (path && (best === null || path.length + 1 < best.length)) best = [...path, e.label];
    }
    return best;
  };
  const here = query.title ? mapName(query.title) : "";
  return (here ? shortest([`t:${here}`]) : null) ?? shortest([...out.keys()].filter((k) => !entered.has(k)));
}

export function appMapLabel(text: string): string {
  return cut(text.trim(), APP_MAP_LABEL_CHARS - 1);
}

function appMapKey(app: string, title: string, layout: string): string {
  return `k${createHash("sha256").update(JSON.stringify([app, title, layout])).digest("hex").slice(0, APP_MAP_KEY_CHARS)}`;
}

export function iosScreenApp(phoneState: unknown): string {
  const s = (phoneState ?? {}) as { packageName?: unknown; currentApp?: unknown };
  for (const v of [s.packageName, s.currentApp]) if (typeof v === "string" && v.trim() !== "") return v.trim();
  return "";
}

export function appMapAction(toolName: string, args: Record<string, unknown>, touched: string): AppMapAction | undefined {
  const verb = VERBS[toolName];
  if (!verb) return undefined;
  if (touched.trim() !== "") return { verb, kind: "label", value: appMapLabel(touched) };
  if (verb === "open_app" && typeof args.app === "string") return { verb, kind: "res", value: appMapLabel(args.app) };
  return { verb, kind: "point", value: "" };
}

export class AppMapRecorder {
  private readonly screens = new Map<string, AppMapScreen>();
  private readonly edges = new Map<string, AppMapEdge>();
  private readonly keys = new WeakMap<RawScreen, string>();
  private lastRead: string | undefined;
  private fresh = true;
  private pending: { from: string; action: AppMapAction } | null = null;

  constructor(
    private readonly sessionId: string,
    private readonly platform: "android" | "ios",
  ) {}

  noteScreen(raw: RawScreen, tree: string, project: (text: string) => string): void {
    if (raw.app.trim() === "") {
      this.lastRead = undefined;
      this.fresh = true;
      return;
    }
    const { title } = screenText(raw.heading, project);
    const key = appMapKey(raw.app, title, raw.layout);
    const seen = this.screens.get(key);
    const stored = seen !== undefined || this.screens.size < APP_MAP_SCREENS_MAX;
    this.lastRead = stored ? key : undefined;
    this.fresh = true;
    if (!stored) return;
    this.keys.set(raw, key);
    if (seen) return;
    const controls: string[] = [];
    for (const label of controlLabels(tree)) {
      const cutLabel = appMapLabel(label);
      if (cutLabel !== "" && !controls.includes(cutLabel)) controls.push(cutLabel);
      if (controls.length >= APP_MAP_CONTROLS_MAX) break;
    }
    this.screens.set(key, { key, app: raw.app, title, layout: raw.layout, controls });
  }

  noteAction(before: RawScreen | null | undefined, action: AppMapAction | undefined, after: RawScreen | null | undefined): void {
    if (!before || !after || !action) return;
    const from = this.keys.get(before);
    const to = this.keys.get(after);
    if (from && to) this.addEdge(from, action, to);
  }

  startSteps(): void {
    this.fresh = true;
    this.pending = null;
  }

  noteStep(action: AppMapAction | undefined): void {
    this.settle();
    this.pending = this.fresh && this.lastRead !== undefined && action ? { from: this.lastRead, action } : null;
    this.fresh = false;
  }

  endSteps(): void {
    this.settle();
  }

  private settle(): void {
    const p = this.pending;
    this.pending = null;
    if (p && this.fresh && this.lastRead !== undefined) this.addEdge(p.from, p.action, this.lastRead);
  }

  private addEdge(from: string, action: AppMapAction, to: string): void {
    if (from === to) return;
    const id = JSON.stringify([from, action.kind, action.value, action.verb, to]);
    const edge = this.edges.get(id);
    if (edge) {
      edge.count++;
      return;
    }
    if (this.edges.size >= APP_MAP_EDGES_MAX) return;
    this.edges.set(id, { from, app: this.screens.get(from)!.app, action, to, count: 1 });
  }

  snapshot(): AppMapGraph {
    return {
      screens: [...this.screens.values()].map((s) => ({ key: s.key, app: s.app, title: s.title })),
      edges: [...this.edges.values()].map((e) => ({ from: e.from, to: e.to, action: { ...e.action }, count: e.count })),
    };
  }

  payload(): AppMapPayload | null {
    if (this.screens.size === 0 && this.edges.size === 0) return null;
    return {
      session_id: this.sessionId,
      platform: this.platform,
      screens: [...this.screens.values()],
      edges: [...this.edges.values()],
    };
  }
}
