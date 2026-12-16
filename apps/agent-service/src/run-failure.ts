/** A run that did not start, with a message the person who started it may read. */
export class RunRefusedError extends Error {}

const RECORDING_REFUSED_PREFIX = "Recording could not start";

export class RecordingStartRefusedError extends RunRefusedError {
  readonly code = "recording_not_started";
  constructor(readonly reason: string) {
    super(`${RECORDING_REFUSED_PREFIX} (${reason}) — the turn did not run on the phone.`);
    this.name = "RecordingStartRefusedError";
  }
}

export function runFailureMessage(err: unknown): string {
  return err instanceof RunRefusedError
    ? err.message
    : "The agent runtime ended unexpectedly — the session could not continue.";
}
