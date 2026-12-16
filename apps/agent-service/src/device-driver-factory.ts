import type { DeviceDriver } from "@lusor/local/device-driver";
import { RunRefusedError } from "./run-failure.js";
import { createGuardedScreenDriver, type GuardedPhoneDriver, type ScreenGuardConfig } from "./screen-guard.js";

/** A driver that may also report whether its phone is connected: "connected", the seconds it has been offline, or null when unknown. */
export type PresenceDriver = DeviceDriver & { presence?(signal?: AbortSignal): Promise<number | "connected" | null> };

export type DeviceDriverFactory =
  (deviceApiUrl: string, deviceId: string, platform: "android" | "ios", internalApiToken: string) => PresenceDriver;

let factory: DeviceDriverFactory | null = null;

/** Builds the driver of a run started without `SessionOptions.deviceDriver`. */
export function registerDeviceDriverFactory(next: DeviceDriverFactory): void {
  factory = next;
}

export const NO_DEVICE_DRIVER = "no device driver: pass SessionOptions.deviceDriver or register a device driver factory";

export function deviceDriverFactoryRegistered(): boolean {
  return factory !== null;
}

function resolveRawDriver(...target: Parameters<DeviceDriverFactory>): PresenceDriver {
  if (!factory) throw new RunRefusedError(NO_DEVICE_DRIVER);
  return factory(...target);
}

export interface GuardedDriverTarget {
  deviceDriver?: DeviceDriver;
  deviceApiUrl: string;
  deviceId: string;
  platform: "android" | "ios";
  internalApiToken: string;
}

export function createGuardedPhoneDriver(target: GuardedDriverTarget, guard: ScreenGuardConfig): GuardedPhoneDriver {
  const raw: PresenceDriver =
    target.deviceDriver ?? resolveRawDriver(target.deviceApiUrl, target.deviceId, target.platform, target.internalApiToken);
  return createGuardedScreenDriver(raw, guard);
}
