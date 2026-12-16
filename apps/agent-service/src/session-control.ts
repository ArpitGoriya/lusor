import type { RunConfig } from "./types.js";

export interface DeviceCapabilities {
  privileged: boolean;
  shell: boolean;
  notifications: boolean;
  ownAndroid: boolean;
  a11yEngine: boolean;
}

export const NO_DEVICE_CAPABILITIES: DeviceCapabilities = {
  privileged: false, shell: false, notifications: false, ownAndroid: false, a11yEngine: false,
};

/** A hosted phone's recorder and capability probe. */
export interface SessionControl {
  /** True when the run records, false when it runs unrecorded. Throws `RecordingStartRefusedError` when the recorder is refused. */
  startRecording(req: RunConfig, signal?: AbortSignal): Promise<boolean>;
  /** The run's unbilled live video, for a run that does not record. */
  startRunVideo(req: RunConfig, deviceId: string, token: string, signal?: AbortSignal): Promise<void>;
  /** True once the recorder is stopped or was never started. */
  stopRecording(req: RunConfig, reason: "cancelled" | "session_ended"): Promise<boolean>;
  deviceCapabilities(deviceApiUrl: string, deviceId: string): Promise<DeviceCapabilities>;
}

let control: SessionControl | null = null;

/** With none registered, a run records nothing and its phone reports no capabilities. */
export function registerSessionControl(next: SessionControl): void {
  control = next;
}

export function sessionControl(): SessionControl | null {
  return control;
}
