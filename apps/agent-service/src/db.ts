export interface EventRow {
  session_id: string;
  type: string;
  timestamp: string;
  data: unknown;
  screenshot_id: string | null;
  step_index: number | null;
}

export interface ScreenshotRow {
  id: string;
  session_id: string;
  command_id: string;
  object_key: string;
  timestamp: string;
  step_index: number;
}

export interface CopyRegistration {
  session_id: string; kind: string; artifact_key: string; original_at: string; end_at: string;
  store_id: string; object_key: string; store_location: string;
}

export interface SessionOwner {
  user_id: unknown; tenant_id: unknown; workspace_id: unknown;
  agent_id?: unknown;
  device_id?: unknown; device_name?: unknown;
}

export interface AppMapRows {
  screens: { key: string; app: string; title: string }[];
  edges: { from: string; to: string; verb: string; kind: string; value: string; count: number }[];
}

/** The run database. Every call either resolves or throws the database's own error; each caller decides what a failure means. */
export interface Db {
  insertEvent(row: EventRow, timeoutMs: number): Promise<void>;
  recordingStopReason(sessionId: string, deviceId: string, timeoutMs: number): Promise<string | null>;
  releasePendingRecordingReservation(sessionId: string): Promise<void>;
  followupQueuedPending(sessionId: string, timeoutMs: number): Promise<boolean>;
  registerCopy(args: CopyRegistration): Promise<unknown>;
  completeCopy(copyId: unknown, present: boolean): Promise<void>;
  insertScreenshot(row: ScreenshotRow): Promise<void>;
  deleteScreenshot(id: string): Promise<void>;
  sessionOwner(sessionId: string, timeoutMs: number): Promise<SessionOwner | undefined>;
  /** The workspace's company context; "" when it has none or the row is absent. */
  companyContext(workspaceId: string, timeoutMs: number): Promise<string>;
  appMapRows(workspaceId: string, apps: readonly string[], platform: "android" | "ios", limits: { screens: number; edges: number },
    timeoutMs: number): Promise<AppMapRows>;
}

/** A registered database: `configured()` says whether `db` can be used now. */
export interface DbBinding {
  configured(): boolean;
  db: Db;
}

let binding: DbBinding | null = null;

/** With no database registered, runs write no events and keep no history rows. */
export function registerDb(next: DbBinding): void {
  binding = next;
}

export function dbConfigured(): boolean {
  return binding?.configured() ?? false;
}

export function db(): Db {
  if (!binding) throw new Error("no database is registered");
  return binding.db;
}
