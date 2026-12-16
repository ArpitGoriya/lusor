const DEVICE_ROUTES = ["android_dex", "android_apk", "android_limited", "ios_native", "ios_wda", "ios_link"] as const;
const READ_MODES = ["hybrid", "screen", "tree"] as const;
const SCROLL_CAPABILITIES = ["caught_flick", "held_drag", "plain_swipe"] as const;

export type DeviceRoute = (typeof DEVICE_ROUTES)[number];
type DevicePlatform = "ios" | "android";
export type ProfileReadMode = (typeof READ_MODES)[number];
type ScrollCapability = (typeof SCROLL_CAPABILITIES)[number];
type ForegroundAppCapability = "direct" | "tree_read" | "unsupported";
type LaunchMode = "force_stop_launch" | "terminate_launch" | "back_out";
type BackKind = "key" | "touch";

export interface DeviceProfile {
  readonly platform: DevicePlatform;
  readonly units: "pt" | "px";
  readonly route: DeviceRoute;
  readonly virtual: boolean;
  readonly readMode: ProfileReadMode;
  readonly treeAllowed: boolean;
  readonly foregroundApp: ForegroundAppCapability;
  readonly launchMode: LaunchMode;
  readonly scrollCapability: ScrollCapability;
  readonly canHoldDrag: boolean;
  readonly catchReported: boolean;
  readonly backKind: BackKind;
  readonly streamIngest: boolean;
  readonly frameTracker: boolean;
  readonly checkerConfigured: boolean;
  /** An Android phone with no caught flick that advertises a slow drag (`slow_drag_ms`, a phone over adb): its list moves are
   *  plain swipes of this duration. */
  readonly slowDragMs?: number;
}

export interface DeviceFacts {
  platform: string;
  route: string;
  readMode?: string;
  scroll?: string;
  swipeCatchSchema?: number | null;
  heldDragSchema?: number | null;
  virtual?: boolean;
  treeAllowed?: boolean;
  streamIngest?: boolean;
  frameTracker?: boolean;
  checkerConfigured?: boolean;
  slowDragMs?: number | null;
}

export class DeviceProfileRefusal extends Error {
  override name = "DeviceProfileRefusal";
}

interface RouteTable {
  platform: DevicePlatform;
  foregroundApp: ForegroundAppCapability;
  launchMode: LaunchMode;
  plays: readonly ScrollCapability[];
}

const ROUTES: Readonly<Record<DeviceRoute, RouteTable>> = {
  android_dex: { platform: "android", foregroundApp: "direct", launchMode: "force_stop_launch", plays: ["caught_flick", "held_drag", "plain_swipe"] },
  android_apk: { platform: "android", foregroundApp: "direct", launchMode: "force_stop_launch", plays: ["caught_flick", "held_drag", "plain_swipe"] },
  android_limited: { platform: "android", foregroundApp: "unsupported", launchMode: "back_out", plays: ["held_drag", "plain_swipe"] },
  ios_native: { platform: "ios", foregroundApp: "tree_read", launchMode: "terminate_launch", plays: ["held_drag"] },
  ios_wda: { platform: "ios", foregroundApp: "direct", launchMode: "terminate_launch", plays: ["caught_flick", "held_drag"] },
  ios_link: { platform: "ios", foregroundApp: "tree_read", launchMode: "terminate_launch", plays: ["held_drag"] },
};

const GUARDED_CATCH_SCHEMA = 2;

const named = <T extends string>(kind: string, value: string, allowed: readonly T[]): T => {
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new DeviceProfileRefusal(`unknown ${kind} ${JSON.stringify(value)}: expected one of ${allowed.join(", ")}`);
};

function playable(t: RouteTable, facts: DeviceFacts): ScrollCapability[] {
  const caught = (facts.swipeCatchSchema ?? 0) >= GUARDED_CATCH_SCHEMA;
  const held = t.platform === "ios" || (facts.heldDragSchema ?? 0) >= 1;
  return t.plays.filter((c) => (c === "caught_flick" ? caught : c === "held_drag" ? held : true));
}

export function resolveDeviceProfile(facts: DeviceFacts): DeviceProfile {
  const platform = named<DevicePlatform>("platform", facts.platform, ["ios", "android"]);
  const route = named("route", facts.route, DEVICE_ROUTES);
  const t = ROUTES[route];
  if (t.platform !== platform) throw new DeviceProfileRefusal(`route ${route} is an ${t.platform} route, not ${platform}`);
  const readMode = named("read mode", facts.readMode ?? "hybrid", READ_MODES);
  const plays = playable(t, facts);
  let scrollCapability = plays[0]!;
  if (facts.scroll !== undefined) {
    const asked = named("scroll capability", facts.scroll, SCROLL_CAPABILITIES);
    if (!plays.includes(asked)) throw new DeviceProfileRefusal(`route ${route} cannot play ${asked}: it plays ${plays.join(", ")}`);
    scrollCapability = asked;
  }
  return {
    platform,
    units: platform === "ios" ? "pt" : "px",
    route,
    virtual: facts.virtual ?? false,
    readMode,
    treeAllowed: facts.treeAllowed ?? readMode !== "screen",
    foregroundApp: t.foregroundApp,
    launchMode: t.launchMode,
    scrollCapability,
    canHoldDrag: plays.includes("held_drag"),
    catchReported: scrollCapability === "caught_flick",
    backKind: platform === "ios" ? "touch" : "key",
    streamIngest: facts.streamIngest ?? readMode !== "tree",
    frameTracker: facts.frameTracker ?? false,
    checkerConfigured: facts.checkerConfigured ?? false,
    ...(platform === "android" && scrollCapability !== "caught_flick" && (facts.slowDragMs ?? 0) > 0 ? { slowDragMs: facts.slowDragMs! } : {}),
  };
}

interface ObservedRoute {
  platform: string;
  nativeTunnel?: boolean;
  swipeCatchSchema?: number | null;
  heldDragSchema?: number | null;
}

export function observedRoute(o: ObservedRoute): DeviceRoute {
  const platform = named<DevicePlatform>("platform", o.platform, ["ios", "android"]);
  if (platform === "ios") {
    if (o.nativeTunnel === true) return "ios_native";
    if (o.nativeTunnel === false) return "ios_wda";
    return (o.swipeCatchSchema ?? 0) >= GUARDED_CATCH_SCHEMA ? "ios_wda" : "ios_native";
  }
  return o.swipeCatchSchema != null || o.heldDragSchema != null ? "android_dex" : "android_limited";
}
