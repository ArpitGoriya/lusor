import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  DEFAULT_API_BASE_URL,
  DEFAULT_MCP_URL,
  DEFAULT_WEB_BASE_URL,
  parseApiBaseUrl,
  parseLiveViewUrl,
  parseMcpUrl,
  parseScreenshotSrc,
  parseWebBaseUrl,
  redactSecret,
  validateApiKey,
} = require('../dist-test/url.js');
const { createAuthStore, LUSOR_API_KEY_SECRET } = require('../dist-test/auth.js');
const { LusorApiClient, LusorApiError, LusorTimeoutError } = require('../dist-test/api.js');
const { buildDevicePresentation, sortDevicesForSidebar } = require('../dist-test/types.js');

const TEST_TOKEN = ['unit', 'test', 'lusor', 'key', '12345'].join('_');
const VALID_LIVE_ID = 'AbCdEfGhIjKlMnOpQrStUv';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('URL validators enforce https or loopback http and reject @, ?, and # delimiters', () => {
  assert.deepEqual(parseApiBaseUrl(undefined), { ok: true, url: DEFAULT_API_BASE_URL });
  assert.deepEqual(parseApiBaseUrl('https://api.lusor.ai/'), { ok: true, url: 'https://api.lusor.ai' });
  assert.deepEqual(parseApiBaseUrl('http://127.0.0.1:8787/'), { ok: true, url: 'http://127.0.0.1:8787' });
  assert.deepEqual(parseApiBaseUrl('http://localhost:8787'), { ok: true, url: 'http://localhost:8787' });
  assert.deepEqual(parseApiBaseUrl('http://[::1]:8787'), { ok: true, url: 'http://[::1]:8787' });

  assert.deepEqual(parseMcpUrl(''), { ok: true, url: DEFAULT_MCP_URL });
  assert.deepEqual(parseMcpUrl('https://mcp.lusor.ai/mcp/'), { ok: true, url: 'https://mcp.lusor.ai/mcp' });
  assert.deepEqual(parseWebBaseUrl('https://app.lusor.ai/'), { ok: true, url: DEFAULT_WEB_BASE_URL });

  const rejected = [
    'http://api.lusor.ai',
    'http://10.0.0.2:8787',
    'https://user:pass@api.lusor.ai',
    'https://@api.lusor.ai',
    'https://api.lusor.ai?',
    'https://api.lusor.ai?foo=bar',
    'https://api.lusor.ai#',
    'https://api.lusor.ai#section',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://api.lusor.ai/with space',
  ];

  for (const bad of rejected) {
    assert.equal(parseApiBaseUrl(bad).ok, false, `apiBaseUrl should reject ${bad}`);
    assert.equal(parseMcpUrl(bad).ok, false, `mcpUrl should reject ${bad}`);
    assert.equal(parseWebBaseUrl(bad).ok, false, `webBaseUrl should reject ${bad}`);
  }

  assert.equal(parseWebBaseUrl('https://app.lusor.ai/nested').ok, false);
});

test('parseLiveViewUrl strictly allows configured webBaseUrl origin + /live/<token>', () => {
  const valid = parseLiveViewUrl(`https://app.lusor.ai/live/${VALID_LIVE_ID}`, 'https://app.lusor.ai');
  assert.deepEqual(valid, { ok: true, url: `https://app.lusor.ai/live/${VALID_LIVE_ID}` });

  const legacy = parseLiveViewUrl(
    'https://app.lusor.ai/live/lv1.eyJ2IjoxfQ.AbCdEfGhIjKlMnOpQrStUv',
    'https://app.lusor.ai',
  );
  assert.equal(legacy.ok, true);

  const loopback = parseLiveViewUrl(
    `http://127.0.0.1:5173/live/${VALID_LIVE_ID}`,
    'http://127.0.0.1:5173',
  );
  assert.equal(loopback.ok, true);

  const rejected = [
    `https://evil.example/live/${VALID_LIVE_ID}`,
    `http://app.lusor.ai/live/${VALID_LIVE_ID}`,
    `https://user@app.lusor.ai/live/${VALID_LIVE_ID}`,
    `https://app.lusor.ai/live/${VALID_LIVE_ID}?token=1`,
    `https://app.lusor.ai/live/${VALID_LIVE_ID}#hash`,
    `https://app.lusor.ai/live/${VALID_LIVE_ID}/extra`,
    `https://app.lusor.ai/other/${VALID_LIVE_ID}`,
    `https://app.lusor.ai/foo/../live/${VALID_LIVE_ID}`,
    'https://app.lusor.ai/live/short',
    'javascript:alert(1)',
  ];

  for (const bad of rejected) {
    assert.equal(
      parseLiveViewUrl(bad, 'https://app.lusor.ai').ok,
      false,
      `liveViewUrl should reject ${bad}`,
    );
  }
});

test('parseScreenshotSrc accepts image data URLs and HTTPS URLs while rejecting unsafe schemes', () => {
  assert.equal(parseScreenshotSrc('data:image/png;base64,iVBORw0KGgo=').ok, true);
  assert.equal(parseScreenshotSrc('https://cdn.example.com/frame.png?sig=abc').ok, true);
  assert.equal(parseScreenshotSrc('data:text/html;base64,PHNjcmlwdD4=').ok, false);
  assert.equal(parseScreenshotSrc('javascript:alert(1)').ok, false);
  assert.equal(parseScreenshotSrc('http://example.com/frame.png').ok, false);
});

test('AuthStore stores and clears API keys via SecretStorage and notifies listeners', async () => {
  const backing = new Map();
  let changeListener = null;
  const secrets = {
    async get(key) {
      return backing.get(key);
    },
    async store(key, value) {
      backing.set(key, value);
      changeListener?.({ key });
    },
    async delete(key) {
      backing.delete(key);
      changeListener?.({ key });
    },
    onDidChange(listener) {
      changeListener = listener;
      return {
        dispose() {
          changeListener = null;
        },
      };
    },
  };

  const auth = createAuthStore(secrets);
  let changes = 0;
  const sub = auth.onDidChange(() => {
    changes += 1;
  });

  assert.equal(await auth.hasApiKey(), false);
  assert.equal(await auth.getApiKey(), undefined);

  await auth.setApiKey(`  ${TEST_TOKEN}  `);
  assert.equal(backing.get(LUSOR_API_KEY_SECRET), TEST_TOKEN);
  assert.equal(await auth.hasApiKey(), true);
  assert.equal(await auth.getApiKey(), TEST_TOKEN);
  assert.equal(changes, 1);

  await assert.rejects(() => auth.setApiKey('   '), /non-empty token/);
  await assert.rejects(() => auth.setApiKey('bad key with space'), /without spaces/);

  await auth.clearApiKey();
  assert.equal(await auth.hasApiKey(), false);
  assert.equal(changes, 2);
  sub.dispose();
});

test('LusorApiClient handles devices, workspaces, power actions, apps, and secret redaction', async () => {
  const calls = [];
  const client = new LusorApiClient({
    apiKey: TEST_TOKEN,
    apiBaseUrl: 'https://api.lusor.ai',
    webBaseUrl: 'https://app.lusor.ai',
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      if (url === 'https://api.lusor.ai/v1/workspaces' && init?.method === 'GET') {
        return jsonResponse({
          data: [
            {
              workspaceId: '550e8400-e29b-41d4-a716-446655440000',
              tenantId: 'tenant-1',
              name: 'Primary',
              slug: 'primary',
              createdAt: '2026-01-01T00:00:00Z',
            },
          ],
        });
      }
      if (url === 'https://api.lusor.ai/v1/devices' && init?.method === 'GET') {
        return jsonResponse({
          data: [
            {
              id: 'dev-cloud-android',
              name: 'Android Cloud 1',
              tier: 'cloud_managed',
              planId: 'hourly',
              padKind: 'timed',
              timedPowerState: 'paused',
              installMode: 'android_catalog',
              pairedAt: '2026-01-01T00:00:00Z',
              connected: false,
              platform: 'android',
              paused: false,
            },
            {
              id: 'dev-cloud-iphone',
              name: 'iPhone Cloud 1',
              tier: 'cloud_managed',
              planId: 'cloud_iphone',
              installMode: 'vphone_catalog',
              pairedAt: '2026-01-01T00:00:00Z',
              connected: true,
              platform: 'ios',
              paused: false,
              occupancy: { active: null, queue: [], assigned: [] },
            },
            {
              id: 'dev-own-android',
              name: 'Pixel Own',
              tier: 'byod',
              planId: 'personal',
              installMode: 'agent_app_store',
              pairedAt: '2026-01-01T00:00:00Z',
              connected: true,
              platform: 'android',
              paused: false,
              occupancy: {
                active: { sessionId: 'sess-1', agentName: 'QA', startedAt: '2026-01-01T00:00:00Z' },
                queue: [],
                assigned: [],
              },
            },
          ],
        });
      }
      if (url.endsWith('/pause') && init?.method === 'POST') {
        return jsonResponse({ data: { deviceId: 'dev-cloud-android', status: 'paused', alreadyPaused: false } });
      }
      if (url.endsWith('/resume') && init?.method === 'POST') {
        return jsonResponse({
          data: { deviceId: 'dev-cloud-android', status: 'running', alreadyAwake: false, proxyReapplied: true },
        });
      }
      if (url.endsWith('/restart') && init?.method === 'POST') {
        return jsonResponse({
          data: { deviceId: 'dev-cloud-iphone', restartId: 'rst-1', state: 'accepted', startedAt: '2026-01-01T00:00:00Z' },
        });
      }
      if (url.endsWith('/apps') && init?.method === 'GET') {
        return jsonResponse({
          apps: [
            { package: 'com.apple.Preferences', name: 'Settings', version: '1.0' },
            { package: 'com.example.shop' },
          ],
        });
      }
      return jsonResponse({ error: 'invalid_api_key', message: `Rejected ${TEST_TOKEN}` }, 401);
    },
  });

  const wsId = await client.resolveWorkspaceId();
  assert.equal(wsId, '550e8400-e29b-41d4-a716-446655440000');

  const devices = await client.listDevices();
  assert.equal(devices.length, 3);

  const sorted = sortDevicesForSidebar(devices);
  assert.deepEqual(
    sorted.map((d) => d.id),
    ['dev-cloud-iphone', 'dev-own-android', 'dev-cloud-android'],
  );

  const pausedPres = buildDevicePresentation(sorted[2]);
  assert.equal(pausedPres.description, 'Cloud Android · Paused');
  assert.equal(pausedPres.contextValue, 'device:cloud_android:paused:resumable');

  const busyPres = buildDevicePresentation(sorted[1]);
  assert.equal(busyPres.description, 'Own Android · Busy');
  assert.equal(busyPres.contextValue, 'device:own_phone:busy');

  const readyIphonePres = buildDevicePresentation(sorted[0]);
  assert.equal(readyIphonePres.description, 'Cloud iPhone · Ready');
  assert.equal(readyIphonePres.contextValue, 'device:cloud_iphone:ready');

  const paused = await client.pauseDevice(wsId, 'dev-cloud-android');
  assert.equal(paused.status, 'paused');

  const resumed = await client.resumeDevice(wsId, 'dev-cloud-android');
  assert.equal(resumed.status, 'running');
  assert.equal(resumed.proxyReapplied, true);

  const restarted = await client.restartDevice(wsId, 'dev-cloud-iphone');
  assert.equal(restarted.restartId, 'rst-1');

  const apps = await client.listApps(wsId, 'dev-cloud-iphone');
  assert.equal(apps.apps.length, 2);
  assert.equal(apps.apps[0].package, 'com.apple.Preferences');
  assert.equal(apps.apps[0].name, 'Settings');

  for (const call of calls) {
    assert.equal(call.init.redirect, 'error');
    assert.equal(call.init.headers['X-Api-Key'], TEST_TOKEN);
  }

  await assert.rejects(
    () => client.stopInteract('missing-task'),
    (err) => {
      assert.ok(err instanceof LusorApiError);
      assert.equal(err.statusCode, 401);
      assert.equal(err.errorCode, 'invalid_api_key');
      assert.equal(err.message.includes(TEST_TOKEN), false);
      assert.equal(err.message.includes('[REDACTED]'), true);
      return true;
    },
  );

  assert.equal(redactSecret(`Authorization: Bearer ${TEST_TOKEN}`, TEST_TOKEN).includes(TEST_TOKEN), false);
  assert.equal(validateApiKey(` ${TEST_TOKEN} `), TEST_TOKEN);
});

test('LusorApiClient startInteract polls until completed, validates liveViewUrl, and handles continue/stop', async () => {
  let polls = 0;
  let startedCallbackInfo = null;

  const client = new LusorApiClient({
    apiKey: TEST_TOKEN,
    apiBaseUrl: 'https://api.lusor.ai',
    webBaseUrl: 'https://app.lusor.ai',
    pollIntervalMs: 10,
    pollTimeoutMs: 500,
    fetchImpl: async (url, init) => {
      if (url === 'https://api.lusor.ai/v1/interact' && init?.method === 'POST') {
        return jsonResponse(
          {
            id: 'task-1',
            liveViewUrl: `https://app.lusor.ai/live/${VALID_LIVE_ID}`,
          },
          202,
        );
      }
      if (url === 'https://api.lusor.ai/v1/interact/task-1' && init?.method === 'GET') {
        polls += 1;
        if (polls === 1) {
          return jsonResponse({
            success: true,
            status: 'processing',
            output: null,
            recordingUrl: 'https://api.lusor.ai/v1/sessions/task-1/recording',
            error: null,
          });
        }
        return jsonResponse({
          success: true,
          status: 'completed',
          output: JSON.stringify([
            {
              type: 'screenshot',
              ok: true,
              durationMs: 120,
              screenshot: 'data:image/png;base64,iVBORw0KGgo=',
              mimeType: 'image/png',
              width: 1080,
              height: 2340,
            },
          ]),
          recordingUrl: 'https://api.lusor.ai/v1/sessions/task-1/recording',
          error: null,
          creditsUsed: 1,
        });
      }
      if (url === 'https://api.lusor.ai/v1/interact/task-1' && init?.method === 'POST') {
        return jsonResponse({ id: 'task-1' }, 202);
      }
      if (url === 'https://api.lusor.ai/v1/interact/task-1/stop' && init?.method === 'POST') {
        return jsonResponse({
          success: true,
          id: 'task-1',
          status: 'stopped',
          sessionDurationMs: 4200,
          creditsBilled: 2,
        });
      }
      throw new Error(`Unexpected request: ${init?.method} ${url}`);
    },
  });

  const startResult = await client.startInteract({
    device: 'dev-1',
    direct: [{ type: 'screenshot' }],
    onStarted: (info) => {
      startedCallbackInfo = info;
    },
  });

  assert.deepEqual(startedCallbackInfo, {
    id: 'task-1',
    liveViewUrl: `https://app.lusor.ai/live/${VALID_LIVE_ID}`,
  });
  assert.equal(polls, 2);
  assert.equal(startResult.status, 'completed');
  assert.equal(startResult.screenshot?.src, 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(startResult.screenshot?.width, 1080);
  assert.equal(startResult.screenshot?.height, 2340);

  const contResult = await client.continueInteract('task-1', {
    direct: [{ type: 'tap', x: 100, y: 200 }, { type: 'screenshot' }],
  });
  assert.equal(contResult.status, 'completed');
  assert.equal(contResult.screenshot?.width, 1080);

  const stopped = await client.stopInteract('task-1');
  assert.equal(stopped.success, true);
  assert.equal(stopped.sessionDurationMs, 4200);
});

test('LusorApiClient drops unverified cross-origin liveViewUrl and times out when polling never finishes', async () => {
  const client = new LusorApiClient({
    apiKey: TEST_TOKEN,
    apiBaseUrl: 'https://api.lusor.ai',
    webBaseUrl: 'https://app.lusor.ai',
    pollIntervalMs: 10,
    pollTimeoutMs: 120,
    fetchImpl: async (url, init) => {
      if (url === 'https://api.lusor.ai/v1/interact' && init?.method === 'POST') {
        return jsonResponse(
          {
            id: 'task-bad-live',
            liveViewUrl: `https://untrusted.example/live/${VALID_LIVE_ID}`,
          },
          202,
        );
      }
      return jsonResponse({
        success: true,
        status: 'processing',
        output: null,
        recordingUrl: 'https://api.lusor.ai/v1/sessions/task-bad-live/recording',
        error: null,
      });
    },
  });

  const nonWaiting = await client.startInteract({
    device: 'dev-1',
    direct: [{ type: 'screenshot' }],
    wait: false,
  });
  assert.equal(nonWaiting.liveViewUrl, null);

  await assert.rejects(
    () =>
      client.startInteract({
        device: 'dev-1',
        direct: [{ type: 'screenshot' }],
      }),
    (err) => err instanceof LusorTimeoutError && err.taskId === 'task-bad-live',
  );
});

test('LusorApiClient getActiveTaskLiveView validates webBaseUrl origin, query params, and non-terminal status', async () => {
  const seenUrls = [];
  const client = new LusorApiClient({
    apiKey: TEST_TOKEN,
    apiBaseUrl: 'https://api.lusor.ai',
    webBaseUrl: 'https://app.lusor.ai',
    fetchImpl: async (url, init) => {
      assert.equal(init?.method, 'GET');
      assert.equal(init?.redirect, 'error');
      seenUrls.push(url);
      if (url.includes('/v1/agent/run-active')) {
        return jsonResponse({
          success: true,
          status: 'processing',
          liveViewUrl: `https://app.lusor.ai/live/${VALID_LIVE_ID}`,
        });
      }
      if (url.includes('/v1/agent/run-human')) {
        return jsonResponse({
          success: true,
          status: 'awaiting_human',
          liveViewUrl: `https://app.lusor.ai/live/${VALID_LIVE_ID}`,
        });
      }
      if (url.includes('/v1/agent/run-foreign')) {
        return jsonResponse({
          success: true,
          status: 'processing',
          liveViewUrl: `https://evil.example/live/${VALID_LIVE_ID}`,
        });
      }
      if (url.includes('/v1/agent/run-done')) {
        return jsonResponse({
          success: true,
          status: 'completed',
          liveViewUrl: `https://app.lusor.ai/live/${VALID_LIVE_ID}`,
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  const active = await client.getActiveTaskLiveView('run-active', {
    workspaceId: 'ws-1',
    expiresIn: 600,
  });
  assert.deepEqual(active, {
    id: 'run-active',
    status: 'processing',
    liveViewUrl: `https://app.lusor.ai/live/${VALID_LIVE_ID}`,
  });
  assert.equal(
    seenUrls[0],
    'https://api.lusor.ai/v1/agent/run-active?workspaceId=ws-1&expiresIn=600',
  );

  const awaiting = await client.getActiveTaskLiveView('run-human');
  assert.equal(awaiting.status, 'awaiting_human');
  assert.equal(awaiting.liveViewUrl, `https://app.lusor.ai/live/${VALID_LIVE_ID}`);
  assert.equal(seenUrls[1], 'https://api.lusor.ai/v1/agent/run-human');

  const foreign = await client.getActiveTaskLiveView('run-foreign');
  assert.equal(foreign.status, 'processing');
  assert.equal(foreign.liveViewUrl, null);

  const completed = await client.getActiveTaskLiveView('run-done');
  assert.equal(completed.status, 'completed');
  assert.equal(completed.liveViewUrl, null);
});

test('LusorApiClient getDeviceOccupancy parses active run and idle occupancy with or without workspaceId', async () => {
  const seenUrls = [];
  const client = new LusorApiClient({
    apiKey: TEST_TOKEN,
    apiBaseUrl: 'https://api.lusor.ai',
    webBaseUrl: 'https://app.lusor.ai',
    fetchImpl: async (url, init) => {
      assert.equal(init?.method, 'GET');
      seenUrls.push(url);
      if (url.includes('/workspaces/ws-1/devices/dev-1/occupancy')) {
        return jsonResponse({
          data: {
            active: {
              sessionId: 'run-42',
              agentName: 'Checkout',
              startedAt: '2026-01-01T00:00:00Z',
            },
            queue: [{ id: 'q-1' }],
            assigned: [],
          },
        });
      }
      if (url.endsWith('/v1/devices/dev-2/occupancy')) {
        return jsonResponse({
          data: { active: null, queue: [], assigned: [] },
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  const busy = await client.getDeviceOccupancy('ws-1', 'dev-1');
  assert.deepEqual(busy, {
    active: {
      sessionId: 'run-42',
      agentName: 'Checkout',
      startedAt: '2026-01-01T00:00:00Z',
    },
    queueCount: 1,
  });
  assert.equal(seenUrls[0], 'https://api.lusor.ai/v1/workspaces/ws-1/devices/dev-1/occupancy');

  const idle = await client.getDeviceOccupancy(undefined, 'dev-2');
  assert.deepEqual(idle, { active: null, queueCount: 0 });
  assert.equal(seenUrls[1], 'https://api.lusor.ai/v1/devices/dev-2/occupancy');
});
