export type ValidatedApiBaseUrl = string & { readonly __brand: 'ValidatedApiBaseUrl' };
export type ValidatedMcpUrl = string & { readonly __brand: 'ValidatedMcpUrl' };
export type ValidatedWebBaseUrl = string & { readonly __brand: 'ValidatedWebBaseUrl' };
export type ValidatedLiveViewUrl = string & { readonly __brand: 'ValidatedLiveViewUrl' };
export type ValidatedScreenshotSrc = string & { readonly __brand: 'ValidatedScreenshotSrc' };

export type DeviceTier = 'cloud_managed' | 'byod' | null;

export type DevicePlanId =
  | 'personal'
  | 'virtual'
  | 'glass'
  | 'hourly'
  | 'cloud_iphone'
  | 'unknown';

export type TimedPowerState = 'booting' | 'running' | 'paused' | null;

export type DeviceCategory = 'cloud_iphone' | 'cloud_android' | 'own_phone';

export type DeviceStatusKind = 'ready' | 'busy' | 'paused' | 'booting' | 'offline';

export interface DeviceOccupancyActive {
  readonly sessionId: string;
  readonly agentName: string | null;
  readonly startedAt: string | null;
}

export interface DeviceOccupancy {
  readonly active: DeviceOccupancyActive | null;
  readonly queueCount: number;
}

export interface LusorDevice {
  readonly id: string;
  readonly name: string | null;
  readonly tier: DeviceTier;
  readonly planId: DevicePlanId;
  readonly padKind: 'timed' | null;
  readonly timedPowerState: TimedPowerState;
  readonly timedPausedAt: string | null;
  readonly timedDeleteAt: string | null;
  readonly installMode: string;
  readonly pairedAt: string;
  readonly connected: boolean;
  readonly platform: string | null;
  readonly androidVersion: string | null;
  readonly appVersion: string | null;
  readonly paused: boolean;
  readonly activeRoute: string | null;
  readonly occupancy: DeviceOccupancy | null;
}

export interface LusorWorkspace {
  readonly workspaceId: string;
  readonly tenantId: string;
  readonly name: string;
  readonly slug: string;
  readonly createdAt: string;
}

export interface InstalledApp {
  readonly package: string;
  readonly name: string | null;
  readonly version: string | null;
}

export interface InstalledAppsResult {
  readonly apps: readonly InstalledApp[];
  readonly unsupported: boolean;
  readonly note: string | null;
}

export interface PauseDeviceResult {
  readonly deviceId: string;
  readonly status: 'paused';
  readonly alreadyPaused: boolean;
}

export interface ResumeDeviceResult {
  readonly deviceId: string;
  readonly status: 'running';
  readonly alreadyAwake: boolean;
  readonly proxyReapplied: boolean;
}

export interface RestartDeviceResult {
  readonly deviceId: string;
  readonly restartId: string;
  readonly state: string;
  readonly startedAt: string;
}

export type DirectKeyName =
  | 'Enter'
  | 'Backspace'
  | 'Tab'
  | 'Escape'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Search';

export type DirectAction =
  | { readonly type: 'tap'; readonly x: number; readonly y: number; readonly stealth?: boolean }
  | {
      readonly type: 'swipe';
      readonly startX: number;
      readonly startY: number;
      readonly endX: number;
      readonly endY: number;
      readonly durationMs?: number;
      readonly stealth?: boolean;
    }
  | { readonly type: 'type'; readonly text: string; readonly clear?: boolean; readonly stealth?: boolean }
  | { readonly type: 'key'; readonly key: DirectKeyName }
  | { readonly type: 'clear' }
  | { readonly type: 'back' }
  | { readonly type: 'home' }
  | { readonly type: 'recent' }
  | { readonly type: 'screenshot' }
  | { readonly type: 'state' }
  | { readonly type: 'wait'; readonly ms: number }
  | { readonly type: 'openApp'; readonly app: string; readonly activity?: string }
  | { readonly type: 'stopApp'; readonly app: string };

export type InteractTaskStatus =
  | 'processing'
  | 'awaiting_human'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface DirectScreenshotFrame {
  readonly src: ValidatedScreenshotSrc;
  readonly mimeType: string | null;
  readonly width: number | null;
  readonly height: number | null;
}

export interface DirectActionResult {
  readonly type: string;
  readonly ok: boolean;
  readonly durationMs: number | null;
  readonly error: string | null;
  readonly screenshot: ValidatedScreenshotSrc | null;
  readonly mimeType: string | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly screenWidth: number | null;
  readonly screenHeight: number | null;
}

export interface InteractStatus {
  readonly success: boolean;
  readonly status: InteractTaskStatus;
  readonly output: string | null;
  readonly recordingUrl: string | null;
  readonly error: string | null;
  readonly creditsUsed: number | null;
}

export interface InteractStartInfo {
  readonly id: string;
  readonly liveViewUrl: ValidatedLiveViewUrl | null;
}

export interface ActiveTaskLiveView {
  readonly id: string;
  readonly status: InteractTaskStatus;
  readonly liveViewUrl: ValidatedLiveViewUrl | null;
}

export interface InteractTurnResult {
  readonly id: string;
  readonly liveViewUrl: ValidatedLiveViewUrl | null;
  readonly status: InteractTaskStatus;
  readonly success: boolean;
  readonly output: string | null;
  readonly error: string | null;
  readonly recordingUrl: string | null;
  readonly creditsUsed: number | null;
  readonly directResults: readonly DirectActionResult[];
  readonly screenshot: DirectScreenshotFrame | null;
}

export interface InteractStoppedResult {
  readonly success: boolean;
  readonly id: string;
  readonly status: string;
  readonly sessionDurationMs: number;
  readonly creditsBilled: number | null;
}

export function isIosPlatform(platform: string | null | undefined): boolean {
  if (!platform) return false;
  const normalized = platform.trim().toLowerCase();
  return normalized === 'ios' || normalized === 'iphone';
}

export function classifyDevice(device: Pick<LusorDevice, 'tier' | 'planId' | 'platform' | 'installMode'>): DeviceCategory {
  if (device.tier === 'byod' || device.planId === 'personal') {
    return 'own_phone';
  }
  if (
    device.planId === 'cloud_iphone' ||
    device.installMode === 'vphone_catalog' ||
    isIosPlatform(device.platform)
  ) {
    return 'cloud_iphone';
  }
  return 'cloud_android';
}

export function isPaygCloudAndroid(device: Pick<LusorDevice, 'padKind' | 'planId' | 'tier'>): boolean {
  return device.padKind === 'timed' || (device.tier === 'cloud_managed' && device.planId === 'hourly');
}

export function deviceStatusOf(
  device: Pick<LusorDevice, 'connected' | 'paused' | 'timedPowerState' | 'occupancy'>,
): DeviceStatusKind {
  if (device.timedPowerState === 'paused' || device.paused) {
    return 'paused';
  }
  if (device.timedPowerState === 'booting') {
    return 'booting';
  }
  if (device.connected) {
    return device.occupancy?.active !== null && device.occupancy?.active !== undefined
      ? 'busy'
      : 'ready';
  }
  return 'offline';
}

export function deviceCategoryLabel(device: Pick<LusorDevice, 'tier' | 'planId' | 'platform' | 'installMode'>): string {
  const category = classifyDevice(device);
  switch (category) {
    case 'cloud_iphone':
      return 'Cloud iPhone';
    case 'cloud_android':
      return 'Cloud Android';
    case 'own_phone':
      if (isIosPlatform(device.platform)) return 'Own iPhone';
      if (device.platform?.trim().toLowerCase() === 'android') return 'Own Android';
      return 'Own Phone';
    default: {
      const _exhaustive: never = category;
      return _exhaustive;
    }
  }
}

export function deviceStatusLabel(status: DeviceStatusKind): string {
  switch (status) {
    case 'ready':
      return 'Ready';
    case 'busy':
      return 'Busy';
    case 'paused':
      return 'Paused';
    case 'booting':
      return 'Booting';
    case 'offline':
      return 'Offline';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function deviceDisplayName(device: Pick<LusorDevice, 'id' | 'name'>): string {
  const trimmed = device.name?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : device.id;
}

export interface DevicePresentation {
  readonly label: string;
  readonly description: string;
  readonly contextValue: string;
  readonly status: DeviceStatusKind;
  readonly sortRank: number;
}

const STATUS_SORT_RANK: Record<DeviceStatusKind, number> = {
  ready: 0,
  busy: 1,
  booting: 2,
  paused: 3,
  offline: 4,
};

export function buildDevicePresentation(device: LusorDevice): DevicePresentation {
  const status = deviceStatusOf(device);
  const categoryLabel = deviceCategoryLabel(device);
  const statusLabel = deviceStatusLabel(status);
  const parts: string[] = ['device', classifyDevice(device), status];

  if (isPaygCloudAndroid(device)) {
    if (status === 'paused') {
      parts.push('resumable');
    } else if (status === 'ready' || status === 'busy') {
      parts.push('pausable');
    }
  }

  return {
    label: deviceDisplayName(device),
    description: `${categoryLabel} · ${statusLabel}`,
    contextValue: parts.join(':'),
    status,
    sortRank: STATUS_SORT_RANK[status],
  };
}

export function sortDevicesForSidebar(devices: readonly LusorDevice[]): LusorDevice[] {
  return [...devices].sort((a, b) => {
    const rankDiff =
      STATUS_SORT_RANK[deviceStatusOf(a)] - STATUS_SORT_RANK[deviceStatusOf(b)];
    if (rankDiff !== 0) return rankDiff;
    return deviceDisplayName(a).localeCompare(deviceDisplayName(b));
  });
}
