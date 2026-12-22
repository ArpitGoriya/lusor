import assert from 'node:assert/strict';
import test from 'node:test';
import { LusorApi } from '../credentials/LusorApi.credential.ts';
import { LusorTools } from '../nodes/Lusor/Lusor.ts';
import {
  LusorClient,
  LusorClientError,
  parseBaseUrl,
  validateDirectActions,
} from '../nodes/Lusor/client.ts';

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
  redirect?: RequestRedirect;
}

function createMockFetch(
  handler: (req: RecordedRequest) => { status: number; body?: unknown; headers?: Record<string, string> },
): { fetchFn: typeof fetch; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    if (init?.headers && !(init.headers instanceof Headers) && !Array.isArray(init.headers)) {
      for (const [k, v] of Object.entries(init.headers)) {
        headers[k.toLowerCase()] = String(v);
      }
    }
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    const recorded: RecordedRequest = {
      url,
      method: init?.method ?? 'GET',
      headers,
      body,
      redirect: init?.redirect,
    };
    requests.push(recorded);
    const res = handler(recorded);
    return new Response(res.body === undefined ? '' : JSON.stringify(res.body), {
      status: res.status,
      headers: {
        'content-type': 'application/json',
        ...(res.headers ?? {}),
      },
    });
  }) as typeof fetch;
  return { fetchFn, requests };
}

test('LusorApi credential definition validates credentials via GET /v1/me and redacts secrets', async () => {
  const credential = new LusorApi();
  assert.equal(credential.name, 'lusorApi');
  assert.equal(credential.inputs[0]?.type, 'password');

  const secret = 'lusor_sk_flowise_cred_secret';
  const okMock = createMockFetch((req) => {
    if (req.method === 'GET' && req.url.endsWith('/v1/me')) {
      return { status: 200, body: { id: 'usr_1' } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });

  const valid = await credential.testCredential({ apiKey: secret }, okMock.fetchFn);
  assert.deepEqual(valid, { valid: true });
  assert.equal(okMock.requests[0]?.redirect, 'manual');
  assert.equal(okMock.requests[0]?.headers['x-api-key'], secret);

  const failMock = createMockFetch(() => ({
    status: 401,
    body: { error: `unauthorized:${secret}`, message: `Bad key ${secret}` },
  }));
  const invalid = await credential.testCredential({ apiKey: secret }, failMock.fetchFn);
  assert.equal(invalid.valid, false);
  if (!invalid.valid) {
    assert.equal(invalid.error.includes(secret), false);
    assert.ok(invalid.error.includes('[REDACTED]'));
  }

  const failingClient = new LusorClient({ apiKey: secret, fetchFn: failMock.fetchFn });
  await assert.rejects(
    () => failingClient.listPhones(),
    (error: unknown) =>
      error instanceof LusorClientError &&
      !error.message.includes(secret) &&
      error.message.includes('[REDACTED]') &&
      !error.errorCode?.includes(secret) &&
      error.errorCode === 'unauthorized:[REDACTED]',
  );
});

test('parseBaseUrl enforces HTTPS and strict loopback HTTP without credentials or delimiters', () => {
  assert.deepEqual(parseBaseUrl(undefined), { ok: true, url: 'https://api.lusor.ai' });
  assert.deepEqual(parseBaseUrl('https://api.lusor.ai/'), { ok: true, url: 'https://api.lusor.ai' });
  assert.deepEqual(parseBaseUrl('http://localhost:8787'), { ok: true, url: 'http://localhost:8787' });
  assert.deepEqual(parseBaseUrl('http://127.0.0.1:8787/'), { ok: true, url: 'http://127.0.0.1:8787' });
  assert.deepEqual(parseBaseUrl('http://[::1]:8787'), { ok: true, url: 'http://[::1]:8787' });

  for (const invalid of [
    'http://api.lusor.ai',
    'http://127.0.0.2:8787',
    'https://user:pass@api.lusor.ai',
    'https://@api.lusor.ai',
    'https://api.lusor.ai/@v1',
    'https://api.lusor.ai/user@host',
    'http://localhost:8787/@test',
    'https://api.lusor.ai?x=1',
    'https://api.lusor.ai#sec',
    'https://api.lusor.ai?',
    'https://api.lusor.ai#',
  ]) {
    assert.equal(parseBaseUrl(invalid).ok, false, `expected rejection for ${invalid}`);
  }
});

test('client blocks redirects and enforces 0-based InteractEngine targeting', async () => {
  const secret = 'lusor_sk_redirect_flowise';
  const { fetchFn } = createMockFetch(() => ({
    status: 301,
    headers: { location: 'https://evil.example' },
  }));
  const client = new LusorClient({ apiKey: secret, fetchFn });
  assert.equal(client.toString().includes(secret), false);
  assert.equal(JSON.stringify(client).includes(secret), false);

  await assert.rejects(
    () => client.verifyCredentials(),
    (error: unknown) => error instanceof LusorClientError && error.errorCode === 'redirect_blocked',
  );

  assert.deepEqual(validateDirectActions({ type: 'tap', ref: 'e0', seq: 1 }), {
    type: 'tap',
    ref: 'e0',
    seq: 1,
  });
  assert.deepEqual(validateDirectActions({ type: 'tap', text: 'Continue', index: 0 }), {
    type: 'tap',
    text: 'Continue',
    index: 0,
  });
  assert.deepEqual(validateDirectActions({ type: 'tap', x: 10, y: 20 }), {
    type: 'tap',
    x: 10,
    y: 20,
  });
  assert.deepEqual(
    validateDirectActions({
      type: 'fill',
      selector: { text: 'Search', index: 0 },
      text: 'x',
    }),
    {
      type: 'fill',
      selector: { text: 'Search', index: 0 },
      text: 'x',
    },
  );
  assert.throws(() => validateDirectActions({ type: 'tap', index: 1 }), /bare index/i);
  assert.throws(() => validateDirectActions({ type: 'fill', index: 1, text: 'x' }), /bare index/i);
  assert.throws(
    () =>
      validateDirectActions({
        type: 'fill',
        index: 0,
        selector: { text: 'Search' },
        text: 'x',
      }),
    /Top-level fill\.index/i,
  );
});

test('LusorTools node initializes all 7 structured tools and executes canonical endpoints', async () => {
  const { fetchFn, requests } = createMockFetch((req) => {
    if (req.method === 'GET' && req.url.endsWith('/v1/devices')) {
      return { status: 200, body: { data: [{ id: 'dev_1', name: 'iPhone 16' }] } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/scrape')) {
      return { status: 202, body: { id: 'scr_1' } };
    }
    if (req.method === 'GET' && req.url.endsWith('/v1/scrape/scr_1')) {
      return { status: 200, body: { id: 'scr_1', status: 'completed', data: { markdown: '# OK' } } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/search')) {
      return { status: 202, body: { id: 'sea_1' } };
    }
    if (req.method === 'GET' && req.url.endsWith('/v1/search/sea_1')) {
      return { status: 200, body: { id: 'sea_1', status: 'completed', data: [] } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/crawl')) {
      return { status: 202, body: { id: 'crw_1' } };
    }
    if (req.method === 'GET' && req.url.endsWith('/v1/crawl/crw_1')) {
      return { status: 200, body: { id: 'crw_1', status: 'completed', data: [] } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/map')) {
      return { status: 200, body: { links: ['app://settings/about'] } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/interact')) {
      return { status: 202, body: { id: 'int_1' } };
    }
    if (req.method === 'GET' && req.url.endsWith('/v1/interact/int_1')) {
      return { status: 200, body: { id: 'int_1', status: 'completed', screen: { seq: 1, elements: [] } } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/interact/int_1/stop')) {
      return { status: 200, body: { status: 'stopped' } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/agent')) {
      return { status: 202, body: { id: 'agt_1' } };
    }
    if (req.method === 'GET' && req.url.endsWith('/v1/agent/agt_1')) {
      return { status: 200, body: { id: 'agt_1', status: 'completed', data: 'ok' } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/sessions/agt_1/stop')) {
      return { status: 200, body: { status: 'stopped' } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });

  const node = new LusorTools();
  const tools = await node.init(
    { inputs: { device: 'dev_1' } },
    '',
    {
      credentialData: { apiKey: 'lusor_sk_flowise_test', baseUrl: 'https://api.lusor.ai' },
      fetchFn,
      sleepFn: async () => {},
    },
  );

  assert.deepEqual(
    tools.map((t) => t.name),
    ['scrape', 'search', 'crawl', 'map', 'interact', 'agent', 'list_phones'],
  );

  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

  const phones = JSON.parse(await byName.list_phones.call('{}')) as { data: unknown[] };
  assert.equal(phones.data.length, 1);

  const scraped = JSON.parse(await byName.scrape.call({ url: 'app://settings/about' })) as { status: string };
  assert.equal(scraped.status, 'completed');

  const searched = JSON.parse(
    await byName.search.call({ query: 'espresso', app: 'tiktok' }),
  ) as { status: string };
  assert.equal(searched.status, 'completed');

  const crawled = JSON.parse(await byName.crawl.call({ url: 'app://settings', limit: 2 })) as { status: string };
  assert.equal(crawled.status, 'completed');

  const mapped = JSON.parse(await byName.map.call({ url: 'app://settings' })) as { links: string[] };
  assert.deepEqual(mapped.links, ['app://settings/about']);

  const interacted = JSON.parse(
    await byName.interact.call({
      operation: 'start',
      url: 'app://settings',
      direct: { type: 'tap', ref: 'e0', seq: 1 },
    }),
  ) as { status: string };
  assert.equal(interacted.status, 'completed');

  const stoppedInteract = JSON.parse(
    await byName.interact.call({ operation: 'stop', taskId: 'int_1' }),
  ) as { status: string };
  assert.equal(stoppedInteract.status, 'stopped');

  const agentOut = JSON.parse(await byName.agent.call({ prompt: 'Read battery level' })) as { data: string };
  assert.equal(agentOut.data, 'ok');

  const stoppedSession = JSON.parse(
    await byName.agent.call({ operation: 'stop', taskId: 'agt_1' }),
  ) as { status: string };
  assert.equal(stoppedSession.status, 'stopped');

  const beforeBad = requests.length;
  await assert.rejects(
    () =>
      byName.interact.call({
        operation: 'start',
        direct: { type: 'tap', index: 1 },
      }),
    /bare index/i,
  );
  assert.equal(requests.length, beforeBad);
});
