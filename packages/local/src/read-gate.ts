import type { DeviceDriver } from "./device-driver.js";

export type ReadMode = "screen" | "tree" | "hybrid";

export function parseReadMode(value: string | undefined): ReadMode | null {
  const v = value?.trim().toLowerCase();
  return v === "screen" || v === "tree" || v === "hybrid" ? v : null;
}

export const TREE_READS_NO_PICTURE = "this session reads the accessibility tree only (read mode tree): no screenshot, screen read or screen check";

export type ReadKind = "tree" | "picture";

interface DriverRead {
  kind: ReadKind;
  op: string;
}

const VERB_READS: Readonly<Record<string, ReadKind>> = {
  get_ui_state: "tree", state: "tree", list_rows: "tree", list_open: "tree", nav_back: "tree", list_scroll_to: "tree",
  screenshot: "picture",
};

const tree = (op: string): DriverRead => ({ kind: "tree", op });
const picture = (op: string): DriverRead => ({ kind: "picture", op });

const DRIVER_READS: { readonly [K in keyof DeviceDriver]-?: ((...args: Parameters<NonNullable<DeviceDriver[K]>>) => DriverRead | null) | null } = {
  dispatch: ({ verb }) => {
    const kind = VERB_READS[verb];
    return kind ? { kind, op: verb } : null;
  },
  capture: () => tree("capture"),
  shell: null,
  takeScreenshot: () => picture("takeScreenshot"),
  latestScreenshot: () => picture("latestScreenshot"),
  streamFrame: () => picture("streamFrame"),
  deviceDetails: null,
  vaultCapability: null,
  foregroundApp: null,
  channelShell: null,
  clipboard: null,
  stopRecording: null,
  startRecording: null,
  holdSavedFrames: null,
  readScreen: () => picture("readScreen"),
  pageMotion: () => picture("pageMotion"),
  openIntent: null,
  pushFile: null,
  pullFile: null,
  openBrowserCdp: null,
};

export interface ReadEvent extends DriverRead {
  mode: ReadMode;
  refused?: true;
}

class ReadRefused extends Error {
  override readonly name = "ReadRefused";
  constructor(readonly read: DriverRead) {
    super(read.kind === "tree" ? `screen mode reads no accessibility tree: ${read.op} was not sent` : `${TREE_READS_NO_PICTURE}: ${read.op} was not sent`);
  }
}

export function gatedDriver<D extends DeviceDriver>(driver: D, mode: (read: DriverRead, signal?: AbortSignal) => ReadMode | Promise<ReadMode>,
  onRead: (read: ReadEvent) => void): D {
  const gated: D = Object.create(driver);
  for (const call of Object.keys(DRIVER_READS) as Array<keyof DeviceDriver>) {
    const readOf = DRIVER_READS[call] as ((...args: unknown[]) => DriverRead | null) | null;
    if (!readOf || !driver[call]) continue;
    const send = (driver[call] as (...args: unknown[]) => Promise<unknown>).bind(driver);
    (gated as Record<string, unknown>)[call] = (...args: unknown[]) => {
      const read = readOf(...args);
      if (!read) return send(...args);
      const admit = (now: ReadMode) => {
        const refused = (now === "screen" && read.kind === "tree") || (now === "tree" && read.kind === "picture");
        onRead({ mode: now, ...read, ...(refused ? { refused } : {}) });
        return refused ? Promise.reject(new ReadRefused(read)) : send(...args);
      };
      const now = mode(read, args.find((a): a is AbortSignal => a instanceof AbortSignal));
      return now instanceof Promise ? now.then(admit) : admit(now);
    };
  }
  return gated;
}
