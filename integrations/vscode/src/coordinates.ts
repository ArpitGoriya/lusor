export interface StageBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface DeviceSize {
  readonly width: number;
  readonly height: number;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export type PointerGesture =
  | { readonly kind: 'tap'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'swipe';
      readonly startX: number;
      readonly startY: number;
      readonly endX: number;
      readonly endY: number;
      readonly durationMs: number;
    };

export const DEFAULT_DRAG_THRESHOLD_PX = 10;
export const MIN_SWIPE_DURATION_MS = 120;
export const MAX_SWIPE_DURATION_MS = 1_500;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function mapStagePointToDevice(input: {
  readonly clientX: number;
  readonly clientY: number;
  readonly stage: StageBox;
  readonly device: DeviceSize;
}): Point2D | null {
  const { clientX, clientY, stage, device } = input;
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !Number.isFinite(stage.width) ||
    !Number.isFinite(stage.height) ||
    stage.width <= 0 ||
    stage.height <= 0 ||
    !Number.isFinite(device.width) ||
    !Number.isFinite(device.height) ||
    device.width <= 0 ||
    device.height <= 0
  ) {
    return null;
  }

  const ratioX = clamp((clientX - stage.left) / stage.width, 0, 1);
  const ratioY = clamp((clientY - stage.top) / stage.height, 0, 1);

  const maxX = Math.max(0, Math.round(device.width) - 1);
  const maxY = Math.max(0, Math.round(device.height) - 1);

  return {
    x: clamp(Math.round(ratioX * device.width), 0, maxX),
    y: clamp(Math.round(ratioY * device.height), 0, maxY),
  };
}

export function classifyPointerGesture(input: {
  readonly startClientX: number;
  readonly startClientY: number;
  readonly endClientX: number;
  readonly endClientY: number;
  readonly elapsedMs: number;
  readonly stage: StageBox;
  readonly device: DeviceSize;
  readonly dragThresholdPx?: number;
}): PointerGesture | null {
  const start = mapStagePointToDevice({
    clientX: input.startClientX,
    clientY: input.startClientY,
    stage: input.stage,
    device: input.device,
  });
  const end = mapStagePointToDevice({
    clientX: input.endClientX,
    clientY: input.endClientY,
    stage: input.stage,
    device: input.device,
  });
  if (!start || !end) return null;

  const dx = input.endClientX - input.startClientX;
  const dy = input.endClientY - input.startClientY;
  const distance = Math.hypot(dx, dy);
  const threshold = input.dragThresholdPx ?? DEFAULT_DRAG_THRESHOLD_PX;

  if (distance < threshold) {
    return { kind: 'tap', x: start.x, y: start.y };
  }

  const rawDuration = Number.isFinite(input.elapsedMs) ? Math.round(input.elapsedMs) : 300;
  const durationMs = clamp(rawDuration, MIN_SWIPE_DURATION_MS, MAX_SWIPE_DURATION_MS);

  return {
    kind: 'swipe',
    startX: start.x,
    startY: start.y,
    endX: end.x,
    endY: end.y,
    durationMs,
  };
}
