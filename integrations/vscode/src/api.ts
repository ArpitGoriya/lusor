import type {
  ActiveTaskLiveView,
  DeviceOccupancy,
  DevicePlanId,
  DeviceTier,
  DirectAction,
  DirectActionResult,
  DirectScreenshotFrame,
  InstalledApp,
  InstalledAppsResult,
  InteractStartInfo,
  InteractStatus,
  InteractStoppedResult,
  InteractTaskStatus,
  InteractTurnResult,
  LusorDevice,
  LusorWorkspace,
  PauseDeviceResult,
  RestartDeviceResult,
  ResumeDeviceResult,
  TimedPowerState,
  ValidatedApiBaseUrl,
  ValidatedLiveViewUrl,
  ValidatedWebBaseUrl,
} from './types';
import {
  DEFAULT_API_BASE_URL,
  DEFAULT_WEB_BASE_URL,
  parseApiBaseUrl,
  parseLiveViewUrl,
  parseScreenshotSrc,
  parseWebBaseUrl,
  redactSecret,
  validateApiKey,
} from './url';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface LusorApiClientOptions {
  readonly apiKey: string;
  readonly apiBaseUrl?: string;
  readonly webBaseUrl?: string;
  readonly fetchImpl?: FetchLike;
  readonly pollIntervalMs?: number;
  readonly pollTimeoutMs?: number;
}

export interface StartInteractOptions {
  readonly device: string;
  readonly direct: DirectAction | readonly DirectAction[];
  readonly workspaceId?: string;
  readonly expiresIn?: number;
  readonly wait?: boolean;
  readonly pollIntervalMs?: number;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly onStarted?: (info: InteractStartInfo) => void;
}

export interface ContinueInteractOptions {
  readonly direct: DirectAction | readonly DirectAction[];
  readonly workspaceId?: string;
  readonly wait?: boolean;
  readonly pollIntervalMs?: number;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
}

export interface GetActiveTaskLiveViewOptions {
  readonly workspaceId?: string;
  readonly expiresIn?: number;
  readonly signal?: AbortSignal;
}

export class LusorApiError extends Error {
  readonly statusCode: number | undefined;
  readonly errorCode: string | undefined;

  constructor(
    message: string,
    options?: {
      readonly statusCode?: number;
      readonly errorCode?: string;
    },
  ) {
    super(message);
    this.name = 'LusorApiError';
    this.statusCode = options?.statusCode;
    this.errorCode = options?.errorCode;
  }
}

export interface LusorApiErrorLike extends Error {
  readonly statusCode: number | undefined;
  readonly errorCode: string | undefined;
}

export function isLusorApiError(err: unknown): err is LusorApiErrorLike {
  if (err instanceof LusorApiError) return true;
  if (!(err instanceof Error) || err.name !== 'LusorApiError') return false;
  const statusCode: unknown = Reflect.get(err, 'statusCode');
  const errorCode: unknown = Reflect.get(err, 'errorCode');
  const validStatus = statusCode === undefined || typeof statusCode === 'number';
  const validCode = errorCode === undefined || typeof errorCode === 'string';
  return validStatus && validCode && ('statusCode' in err || 'errorCode' in err);
}

export class LusorTimeoutError extends LusorApiError {
  readonly taskId: string;

  constructor(message: string, taskId: string) {
    super(message, { errorCode: 'timeout' });
    this.name = 'LusorTimeoutError';
    this.taskId = taskId;
  }
}

const DEFAULT_POLL_INTERVAL_MS = 800;
const DEFAULT_POLL_TIMEOUT_MS = 60_000;
const TERMINAL_STATUSES: ReadonlySet<InteractTaskStatus> = new Set([
  'completed',
  'failed',
  'cancelled',
  'awaiting_human',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function readFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseTier(raw: unknown): DeviceTier {
  if (raw === 'cloud_managed' || raw === 'byod') return raw;
  return null;
}

function parsePlanId(raw: unknown): DevicePlanId {
  switch (raw) {
    case 'personal':
    case 'virtual':
    case 'glass':
    case 'hourly':
    case 'cloud_iphone':
    case 'unknown':
      return raw;
    default:
      return 'unknown';
  }
}

function parseTimedPowerState(raw: unknown): TimedPowerState {
  if (raw === 'booting' || raw === 'running' || raw === 'paused') return raw;
  return null;
}

function parseOccupancy(raw: unknown): DeviceOccupancy | null {
  if (!isRecord(raw)) return null;
  const activeRaw = raw.active;
  let active: DeviceOccupancy['active'] = null;
  if (isRecord(activeRaw)) {
    const sessionId = readNonEmptyString(activeRaw.sessionId);
    if (sessionId) {
      active = {
        sessionId,
        agentName: readString(activeRaw.agentName),
        startedAt: readString(activeRaw.startedAt),
      };
    }
  }
  const queueCount = Array.isArray(raw.queue) ? raw.queue.length : 0;
  return { active, queueCount };
}

function parseDevice(raw: unknown): LusorDevice | null {
  if (!isRecord(raw)) return null;
  const id = readNonEmptyString(raw.id);
  if (!id) return null;
  return {
    id,
    name: readString(raw.name),
    tier: parseTier(raw.tier),
    planId: parsePlanId(raw.planId),
    padKind: raw.padKind === 'timed' ? 'timed' : null,
    timedPowerState: parseTimedPowerState(raw.timedPowerState),
    timedPausedAt: readString(raw.timedPausedAt),
    timedDeleteAt: readString(raw.timedDeleteAt),
    installMode: readString(raw.installMode) ?? 'agent_app_store',
    pairedAt: readString(raw.pairedAt) ?? '',
    connected: readBoolean(raw.connected) ?? false,
    platform: readString(raw.platform),
    androidVersion: readString(raw.androidVersion),
    appVersion: readString(raw.appVersion),
    paused: readBoolean(raw.paused) ?? false,
    activeRoute: readString(raw.activeRoute),
    occupancy: parseOccupancy(raw.occupancy),
  };
}

function parseWorkspace(raw: unknown): LusorWorkspace | null {
  if (!isRecord(raw)) return null;
  const workspaceId = readNonEmptyString(raw.workspaceId);
  if (!workspaceId) return null;
  return {
    workspaceId,
    tenantId: readString(raw.tenantId) ?? '',
    name: readString(raw.name) ?? workspaceId,
    slug: readString(raw.slug) ?? '',
    createdAt: readString(raw.createdAt) ?? '',
  };
}

function parseInstalledApp(raw: unknown): InstalledApp | null {
  if (!isRecord(raw)) return null;
  const pkg = readNonEmptyString(raw.package);
  if (!pkg) return null;
  return {
    package: pkg,
    name: readNonEmptyString(raw.name),
    version: readNonEmptyString(raw.version),
  };
}

function parseDirectResultEntry(raw: unknown): DirectActionResult | null {
  if (!isRecord(raw)) return null;
  const type = readNonEmptyString(raw.type);
  if (!type) return null;

  let screenshot = null;
  if (typeof raw.screenshot === 'string') {
    const parsedSrc = parseScreenshotSrc(raw.screenshot);
    if (parsedSrc.ok) {
      screenshot = parsedSrc.url;
    }
  }

  return {
    type,
    ok: readBoolean(raw.ok) ?? false,
    durationMs: readFiniteNumber(raw.durationMs),
    error: readString(raw.error),
    screenshot,
    mimeType: readString(raw.mimeType),
    width: readFiniteNumber(raw.width),
    height: readFiniteNumber(raw.height),
    screenWidth: readFiniteNumber(raw.screenWidth),
    screenHeight: readFiniteNumber(raw.screenHeight),
  };
}

export function parseDirectOutput(output: string | null): {
  readonly results: readonly DirectActionResult[];
  readonly screenshot: DirectScreenshotFrame | null;
} {
  if (!output) {
    return { results: [], screenshot: null };
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(output);
  } catch {
    return { results: [], screenshot: null };
  }

  const rawList = Array.isArray(decoded) ? decoded : [decoded];
  const results: DirectActionResult[] = [];
  for (const item of rawList) {
    const parsed = parseDirectResultEntry(item);
    if (parsed) results.push(parsed);
  }

  let screenshot: DirectScreenshotFrame | null = null;
  for (let i = results.length - 1; i >= 0; i -= 1) {
    const entry = results[i];
    if (entry && entry.screenshot) {
      screenshot = {
        src: entry.screenshot,
        mimeType: entry.mimeType,
        width: entry.width ?? entry.screenWidth,
        height: entry.height ?? entry.screenHeight,
      };
      break;
    }
  }

  return { results, screenshot };
}

function parseTaskStatus(raw: unknown): InteractTaskStatus | null {
  switch (raw) {
    case 'processing':
    case 'awaiting_human':
    case 'completed':
    case 'failed':
    case 'cancelled':
      return raw;
    default:
      return null;
  }
}

function parseInteractStatus(raw: unknown): InteractStatus {
  if (!isRecord(raw)) {
    throw new LusorApiError('Unexpected response while reading interact task status.');
  }
  const status = parseTaskStatus(raw.status);
  if (!status) {
    throw new LusorApiError('Unexpected interact task status from Lusor API.');
  }
  return {
    success: readBoolean(raw.success) ?? (status !== 'failed' && status !== 'cancelled'),
    status,
    output: readString(raw.output),
    recordingUrl: readString(raw.recordingUrl),
    error: readString(raw.error),
    creditsUsed: readFiniteNumber(raw.creditsUsed),
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new LusorApiError('Operation cancelled.', { errorCode: 'cancelled' }));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new LusorApiError('Operation cancelled.', { errorCode: 'cancelled' }));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export class LusorApiClient {
  private readonly apiKey: string;
  readonly apiBaseUrl: ValidatedApiBaseUrl;
  readonly webBaseUrl: ValidatedWebBaseUrl;
  private readonly fetchImpl: FetchLike;
  private readonly defaultPollIntervalMs: number;
  private readonly defaultPollTimeoutMs: number;

  constructor(options: LusorApiClientOptions) {
    this.apiKey = validateApiKey(options.apiKey);

    const parsedApi = parseApiBaseUrl(options.apiBaseUrl ?? DEFAULT_API_BASE_URL);
    if (!parsedApi.ok) {
      throw new LusorApiError(parsedApi.error, { errorCode: 'invalid_config' });
    }
    this.apiBaseUrl = parsedApi.url;

    const parsedWeb = parseWebBaseUrl(options.webBaseUrl ?? DEFAULT_WEB_BASE_URL);
    if (!parsedWeb.ok) {
      throw new LusorApiError(parsedWeb.error, { errorCode: 'invalid_config' });
    }
    this.webBaseUrl = parsedWeb.url;

    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.defaultPollIntervalMs = Math.max(10, options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS);
    this.defaultPollTimeoutMs = Math.max(100, options.pollTimeoutMs ?? DEFAULT_POLL_TIMEOUT_MS);
  }

  private async requestJson(
    method: 'GET' | 'POST',
    path: string,
    options?: {
      readonly body?: Record<string, unknown>;
      readonly signal?: AbortSignal;
    },
  ): Promise<unknown> {
    const url = `${this.apiBaseUrl}${path}`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Api-Key': this.apiKey,
    };
    let encodedBody: string | undefined;
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      encodedBody = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        body: encodedBody,
        redirect: 'error',
        signal: options?.signal,
      });
    } catch (err) {
      if (err instanceof LusorApiError) throw err;
      const rawMessage = err instanceof Error ? err.message : String(err);
      throw new LusorApiError(
        `Lusor API request failed: ${redactSecret(rawMessage, this.apiKey)}`,
        { errorCode: 'network_error' },
      );
    }

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      let errorCode: string | undefined;
      let detail = `HTTP ${response.status}`;
      if (isRecord(parsed)) {
        const code = readNonEmptyString(parsed.error);
        const msg = readNonEmptyString(parsed.message);
        if (code) errorCode = code;
        if (msg) {
          detail = msg;
        } else if (code) {
          detail = code;
        }
      } else if (rawText.trim().length > 0) {
        detail = rawText.trim().slice(0, 240);
      }
      throw new LusorApiError(
        `Lusor API error (${response.status}): ${redactSecret(detail, this.apiKey)}`,
        { statusCode: response.status, errorCode },
      );
    }

    return parsed;
  }

  async listDevices(workspaceId?: string, signal?: AbortSignal): Promise<readonly LusorDevice[]> {
    const trimmedWs = workspaceId?.trim();
    const path =
      trimmedWs && trimmedWs.length > 0
        ? `/v1/devices?workspaceId=${encodeURIComponent(trimmedWs)}`
        : '/v1/devices';
    const raw = await this.requestJson('GET', path, { signal });
    const rows = isRecord(raw) && Array.isArray(raw.data) ? raw.data : [];
    const devices: LusorDevice[] = [];
    for (const row of rows) {
      const device = parseDevice(row);
      if (device) devices.push(device);
    }
    return devices;
  }

  async getDeviceOccupancy(
    workspaceId: string | undefined,
    deviceId: string,
    signal?: AbortSignal,
  ): Promise<DeviceOccupancy> {
    const trimmedWs = workspaceId?.trim();
    const path =
      trimmedWs && trimmedWs.length > 0
        ? `/v1/workspaces/${encodeURIComponent(trimmedWs)}/devices/${encodeURIComponent(deviceId)}/occupancy`
        : `/v1/devices/${encodeURIComponent(deviceId)}/occupancy`;
    const raw = await this.requestJson('GET', path, { signal });
    const data = isRecord(raw) && isRecord(raw.data) ? raw.data : raw;
    const occupancy = parseOccupancy(data);
    if (!occupancy) {
      throw new LusorApiError('Unexpected device occupancy response from Lusor API.');
    }
    return occupancy;
  }

  async getActiveTaskLiveView(
    sessionId: string,
    options?: GetActiveTaskLiveViewOptions,
  ): Promise<ActiveTaskLiveView> {
    const params = new URLSearchParams();
    const trimmedWs = options?.workspaceId?.trim();
    if (trimmedWs && trimmedWs.length > 0) {
      params.set('workspaceId', trimmedWs);
    }
    if (
      options?.expiresIn !== undefined &&
      Number.isFinite(options.expiresIn) &&
      options.expiresIn > 0
    ) {
      params.set('expiresIn', String(Math.floor(options.expiresIn)));
    }
    const query = params.toString();
    const path = query
      ? `/v1/agent/${encodeURIComponent(sessionId)}?${query}`
      : `/v1/agent/${encodeURIComponent(sessionId)}`;

    const raw = await this.requestJson('GET', path, { signal: options?.signal });
    if (!isRecord(raw)) {
      throw new LusorApiError('Unexpected response while reading active task live view.');
    }
    const status = parseTaskStatus(raw.status);
    if (!status) {
      throw new LusorApiError('Unexpected task status from Lusor API.');
    }

    let liveViewUrl: ValidatedLiveViewUrl | null = null;
    if (
      (status === 'processing' || status === 'awaiting_human') &&
      typeof raw.liveViewUrl === 'string'
    ) {
      const validated = parseLiveViewUrl(raw.liveViewUrl, this.webBaseUrl);
      if (validated.ok) {
        liveViewUrl = validated.url;
      }
    }

    return {
      id: sessionId,
      status,
      liveViewUrl,
    };
  }

  async listWorkspaces(signal?: AbortSignal): Promise<readonly LusorWorkspace[]> {
    const raw = await this.requestJson('GET', '/v1/workspaces', { signal });
    const rows = isRecord(raw) && Array.isArray(raw.data) ? raw.data : [];
    const workspaces: LusorWorkspace[] = [];
    for (const row of rows) {
      const ws = parseWorkspace(row);
      if (ws) workspaces.push(ws);
    }
    return workspaces;
  }

  async resolveWorkspaceId(configuredWorkspaceId?: string, signal?: AbortSignal): Promise<string> {
    const trimmed = configuredWorkspaceId?.trim();
    if (trimmed && trimmed.length > 0) return trimmed;
    const workspaces = await this.listWorkspaces(signal);
    const first = workspaces[0];
    if (!first) {
      throw new LusorApiError(
        'No workspace found for this API key. Set lusor.defaultWorkspaceId or check your key.',
        { errorCode: 'no_workspace' },
      );
    }
    return first.workspaceId;
  }

  async pauseDevice(
    workspaceId: string,
    deviceId: string,
    signal?: AbortSignal,
  ): Promise<PauseDeviceResult> {
    const path = `/v1/workspaces/${encodeURIComponent(workspaceId)}/devices/${encodeURIComponent(deviceId)}/pause`;
    const raw = await this.requestJson('POST', path, { signal });
    const data = isRecord(raw) && isRecord(raw.data) ? raw.data : raw;
    if (!isRecord(data)) {
      throw new LusorApiError('Unexpected pause response from Lusor API.');
    }
    return {
      deviceId: readNonEmptyString(data.deviceId) ?? deviceId,
      status: 'paused',
      alreadyPaused: readBoolean(data.alreadyPaused) ?? false,
    };
  }

  async resumeDevice(
    workspaceId: string,
    deviceId: string,
    signal?: AbortSignal,
  ): Promise<ResumeDeviceResult> {
    const path = `/v1/workspaces/${encodeURIComponent(workspaceId)}/devices/${encodeURIComponent(deviceId)}/resume`;
    const raw = await this.requestJson('POST', path, { signal });
    const data = isRecord(raw) && isRecord(raw.data) ? raw.data : raw;
    if (!isRecord(data)) {
      throw new LusorApiError('Unexpected resume response from Lusor API.');
    }
    return {
      deviceId: readNonEmptyString(data.deviceId) ?? deviceId,
      status: 'running',
      alreadyAwake: readBoolean(data.alreadyAwake) ?? false,
      proxyReapplied: readBoolean(data.proxyReapplied) ?? false,
    };
  }

  async restartDevice(
    workspaceId: string,
    deviceId: string,
    signal?: AbortSignal,
  ): Promise<RestartDeviceResult> {
    const path = `/v1/workspaces/${encodeURIComponent(workspaceId)}/devices/${encodeURIComponent(deviceId)}/restart`;
    const raw = await this.requestJson('POST', path, { signal });
    const data = isRecord(raw) && isRecord(raw.data) ? raw.data : raw;
    if (!isRecord(data)) {
      throw new LusorApiError('Unexpected restart response from Lusor API.');
    }
    return {
      deviceId: readNonEmptyString(data.deviceId) ?? deviceId,
      restartId: readString(data.restartId) ?? '',
      state: readString(data.state) ?? 'accepted',
      startedAt: readString(data.startedAt) ?? '',
    };
  }

  async listApps(
    workspaceId: string,
    deviceId: string,
    options?: { readonly includeSystem?: boolean; readonly signal?: AbortSignal },
  ): Promise<InstalledAppsResult> {
    const query = options?.includeSystem ? '?includeSystem=true' : '';
    const path = `/v1/workspaces/${encodeURIComponent(workspaceId)}/devices/${encodeURIComponent(deviceId)}/apps${query}`;
    const raw = await this.requestJson('GET', path, { signal: options?.signal });
    const payload = isRecord(raw) && isRecord(raw.data) ? raw.data : raw;
    if (!isRecord(payload)) {
      throw new LusorApiError('Unexpected installed apps response from Lusor API.');
    }
    const rawApps = Array.isArray(payload.apps) ? payload.apps : [];
    const apps: InstalledApp[] = [];
    for (const entry of rawApps) {
      const app = parseInstalledApp(entry);
      if (app) apps.push(app);
    }
    return {
      apps,
      unsupported: readBoolean(payload.unsupported) ?? false,
      note: readString(payload.note),
    };
  }

  async getInteractStatus(id: string, signal?: AbortSignal): Promise<InteractStatus> {
    const raw = await this.requestJson('GET', `/v1/interact/${encodeURIComponent(id)}`, { signal });
    return parseInteractStatus(raw);
  }

  private async pollInteract(
    id: string,
    liveViewUrl: ValidatedLiveViewUrl | null,
    options?: {
      readonly pollIntervalMs?: number;
      readonly timeoutMs?: number;
      readonly signal?: AbortSignal;
    },
  ): Promise<InteractTurnResult> {
    const intervalMs = Math.max(10, options?.pollIntervalMs ?? this.defaultPollIntervalMs);
    const timeoutMs = Math.max(100, options?.timeoutMs ?? this.defaultPollTimeoutMs);
    const deadline = Date.now() + timeoutMs;

    while (true) {
      const status = await this.getInteractStatus(id, options?.signal);
      if (TERMINAL_STATUSES.has(status.status)) {
        const parsed = parseDirectOutput(status.output);
        return {
          id,
          liveViewUrl,
          status: status.status,
          success: status.success,
          output: status.output,
          error: status.error,
          recordingUrl: status.recordingUrl,
          creditsUsed: status.creditsUsed,
          directResults: parsed.results,
          screenshot: parsed.screenshot,
        };
      }
      if (Date.now() >= deadline) {
        throw new LusorTimeoutError(`Interact task ${id} did not finish within ${timeoutMs}ms.`, id);
      }
      const remaining = deadline - Date.now();
      await sleep(Math.min(intervalMs, Math.max(10, remaining)), options?.signal);
    }
  }

  async startInteract(options: StartInteractOptions): Promise<InteractTurnResult> {
    const body: Record<string, unknown> = {
      device: options.device,
      direct: options.direct,
    };
    const trimmedWs = options.workspaceId?.trim();
    if (trimmedWs && trimmedWs.length > 0) {
      body.workspaceId = trimmedWs;
    }
    if (options.expiresIn !== undefined && Number.isFinite(options.expiresIn) && options.expiresIn > 0) {
      body.expiresIn = Math.floor(options.expiresIn);
    }

    const raw = await this.requestJson('POST', '/v1/interact', {
      body,
      signal: options.signal,
    });
    if (!isRecord(raw)) {
      throw new LusorApiError('Unexpected response from POST /v1/interact.');
    }
    const id = readNonEmptyString(raw.id);
    if (!id) {
      throw new LusorApiError('POST /v1/interact did not return a task id.');
    }

    let liveViewUrl: ValidatedLiveViewUrl | null = null;
    if (typeof raw.liveViewUrl === 'string') {
      const validated = parseLiveViewUrl(raw.liveViewUrl, this.webBaseUrl);
      if (validated.ok) {
        liveViewUrl = validated.url;
      }
    }

    options.onStarted?.({ id, liveViewUrl });

    if (options.wait === false) {
      return {
        id,
        liveViewUrl,
        status: 'processing',
        success: true,
        output: null,
        error: null,
        recordingUrl: null,
        creditsUsed: null,
        directResults: [],
        screenshot: null,
      };
    }

    return this.pollInteract(id, liveViewUrl, {
      pollIntervalMs: options.pollIntervalMs,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
    });
  }

  async continueInteract(id: string, options: ContinueInteractOptions): Promise<InteractTurnResult> {
    const body: Record<string, unknown> = {
      direct: options.direct,
    };
    const trimmedWs = options.workspaceId?.trim();
    if (trimmedWs && trimmedWs.length > 0) {
      body.workspaceId = trimmedWs;
    }

    await this.requestJson('POST', `/v1/interact/${encodeURIComponent(id)}`, {
      body,
      signal: options.signal,
    });

    if (options.wait === false) {
      return {
        id,
        liveViewUrl: null,
        status: 'processing',
        success: true,
        output: null,
        error: null,
        recordingUrl: null,
        creditsUsed: null,
        directResults: [],
        screenshot: null,
      };
    }

    return this.pollInteract(id, null, {
      pollIntervalMs: options.pollIntervalMs,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
    });
  }

  async stopInteract(id: string, signal?: AbortSignal): Promise<InteractStoppedResult> {
    const raw = await this.requestJson('POST', `/v1/interact/${encodeURIComponent(id)}/stop`, {
      signal,
    });
    if (!isRecord(raw)) {
      throw new LusorApiError('Unexpected response from POST /v1/interact/{id}/stop.');
    }
    return {
      success: readBoolean(raw.success) ?? true,
      id: readNonEmptyString(raw.id) ?? id,
      status: readString(raw.status) ?? 'stopped',
      sessionDurationMs: readFiniteNumber(raw.sessionDurationMs) ?? 0,
      creditsBilled: readFiniteNumber(raw.creditsBilled),
    };
  }
}
