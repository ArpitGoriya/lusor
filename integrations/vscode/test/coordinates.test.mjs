import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  classifyPointerGesture,
  mapStagePointToDevice,
} = require('../dist-test/coordinates.js');

const STAGE = { left: 100, top: 50, width: 360, height: 780 };
const DEVICE = { width: 1080, height: 2340 };

test('mapStagePointToDevice maps stage coordinates accurately and clamps boundaries', () => {
  assert.deepEqual(
    mapStagePointToDevice({ clientX: 100, clientY: 50, stage: STAGE, device: DEVICE }),
    { x: 0, y: 0 },
  );

  assert.deepEqual(
    mapStagePointToDevice({ clientX: 280, clientY: 440, stage: STAGE, device: DEVICE }),
    { x: 540, y: 1170 },
  );

  assert.deepEqual(
    mapStagePointToDevice({ clientX: 460, clientY: 830, stage: STAGE, device: DEVICE }),
    { x: 1079, y: 2339 },
  );

  assert.deepEqual(
    mapStagePointToDevice({ clientX: 20, clientY: 10, stage: STAGE, device: DEVICE }),
    { x: 0, y: 0 },
  );
  assert.deepEqual(
    mapStagePointToDevice({ clientX: 999, clientY: 999, stage: STAGE, device: DEVICE }),
    { x: 1079, y: 2339 },
  );

  assert.equal(
    mapStagePointToDevice({
      clientX: 200,
      clientY: 200,
      stage: { left: 0, top: 0, width: 0, height: 780 },
      device: DEVICE,
    }),
    null,
  );
});

test('classifyPointerGesture distinguishes taps from swipes and clamps swipe duration', () => {
  const tap = classifyPointerGesture({
    startClientX: 280,
    startClientY: 440,
    endClientX: 284,
    endClientY: 443,
    elapsedMs: 80,
    stage: STAGE,
    device: DEVICE,
  });
  assert.deepEqual(tap, { kind: 'tap', x: 540, y: 1170 });

  const swipe = classifyPointerGesture({
    startClientX: 280,
    startClientY: 650,
    endClientX: 280,
    endClientY: 250,
    elapsedMs: 320,
    stage: STAGE,
    device: DEVICE,
  });
  assert.deepEqual(swipe, {
    kind: 'swipe',
    startX: 540,
    startY: 1800,
    endX: 540,
    endY: 600,
    durationMs: 320,
  });

  const fastSwipe = classifyPointerGesture({
    startClientX: 280,
    startClientY: 650,
    endClientX: 280,
    endClientY: 250,
    elapsedMs: 10,
    stage: STAGE,
    device: DEVICE,
  });
  assert.equal(fastSwipe.kind, 'swipe');
  assert.equal(fastSwipe.durationMs, 120);

  const slowSwipe = classifyPointerGesture({
    startClientX: 280,
    startClientY: 650,
    endClientX: 280,
    endClientY: 250,
    elapsedMs: 9000,
    stage: STAGE,
    device: DEVICE,
  });
  assert.equal(slowSwipe.kind, 'swipe');
  assert.equal(slowSwipe.durationMs, 1500);
});
