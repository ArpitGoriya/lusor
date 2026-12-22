import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agentAction,
  crawlAction,
  interactAction,
  listPhonesAction,
  lusor,
  lusorAuth,
  mapAction,
  scrapeAction,
  searchAction,
} from '../src/index.ts';
import {
  LusorClient,
  LusorClientError,
  parseBaseUrl,
  redactSecret,
  validateDirectActions,
} from '../src/lib/common/client.ts';

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
  redirect?: RequestRedirect;
}

function makeMockFetch(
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
    const rawBody = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    const recorded: RecordedRequest = {
      url,
      method: init?.method ?? 'GET',
      headers,
      body: rawBody,
      redirect: init?.redirect,
    };
    requests.push(recorded);
    const result = handler(recorded);
    return new Response(
      result.body === undefined ? '' : JSON.stringify(result.body),
      {
        status: result.status,
        headers: {
          'content-type': 'application/json',
          ...(result.headers ?? {}),
        },
      },
    );
  }) as typeof fetch;
  return { fetchFn, requests };
}

test('piece metadata and actions are registered', () => {
  assert.equal(lusor.name, 'lusor');
  assert.equal(lusor.auth.type, 'SECRET_TEXT');
  assert.deepEqual(
    lusor.actions.map((a) => a.name),
    ['list_phones', 'scrape', 'search', 'crawl', 'map', 'interact', 'agent'],
  );
});

test('parseBaseUrl enforces HTTPS and strict loopback HTTP rules', () => {
  assert.deepEqual(parseBaseUrl(undefined), { ok: true, url: 'https://api.lusor.ai' });
  assert.deepEqual(parseBaseUrl('https://api.lusor.ai/'), { ok: true, url: 'https://api.lusor.ai' });
  assert.deepEqual(parseBaseUrl('http://localhost:8787/'), { ok: true, url: 'http://localhost:8787' });
  assert.deepEqual(parseBaseUrl('http://127.0.0.1:8787'), { ok: true, url: 'http://127.0.0.1:8787' });
  assert.deepEqual(parseBaseUrl('http://[::1]:8787'), { ok: true, url: 'http://[::1]:8787' });

  for (const invalid of [
    'http://api.lusor.ai',
    'http://127.0.0.2:8787',
    'ftp://api.lusor.ai',
    'https://user:pass@api.lusor.ai',
    'https://@api.lusor.ai',
    'https://api.lusor.ai/@v1',
    'https://api.lusor.ai/user@host',
    'http://localhost:8787/@test',
    'https://api.lusor.ai?foo=bar',
    'https://api.lusor.ai#frag',
    'https://api.lusor.ai?',
    'https://api.lusor.ai#',
    'https://api.lusor.ai/?',
    'https://api.lusor.ai/#',
  ]) {
    const parsed = parseBaseUrl(invalid);
    assert.equal(parsed.ok, false, `expected rejection for ${invalid}`);
  }
});

test('client disables redirects and redacts API keys from errors and serialization', async () => {
  const secret = 'lusor_sk_test_secret_value_12345';
  const { fetchFn, requests } = makeMockFetch(() => ({
    status: 302,
    headers: { location: 'https://evil.example/steal' },
  }));
  const client = new LusorClient({
    apiKey: secret,
    baseUrl: 'https://api.lusor.ai',
    fetchFn,
  });

  assert.equal(client.toString().includes(secret), false);
  assert.equal(JSON.stringify(client).includes(secret), false);

  await assert.rejects(
    () => client.verifyCredentials(),
    (error: unknown) => {
      assert.ok(error instanceof LusorClientError);
      assert.equal(error.errorCode, 'redirect_blocked');
      assert.equal(error.statusCode, 302);
      assert.equal(error.message.includes(secret), false);
      return true;
    },
  );
  assert.equal(requests[0]?.redirect, 'manual');
  assert.equal(requests[0]?.headers['x-api-key'], secret);

  const errorMock = makeMockFetch(() => ({
    status: 401,
    body: {
      error: `unauthorized:${secret}`,
      message: `Invalid key ${secret} in X-Api-Key: ${secret}`,
    },
  }));
  const failingClient = new LusorClient({
    apiKey: secret,
    fetchFn: errorMock.fetchFn,
  });
  await assert.rejects(
    () => failingClient.listPhones(),
    (error: unknown) => {
      assert.ok(error instanceof LusorClientError);
      assert.equal(error.message.includes(secret), false);
      assert.ok(error.message.includes('[REDACTED]'));
      assert.equal(error.errorCode?.includes(secret), false);
      assert.equal(error.errorCode, 'unauthorized:[REDACTED]');
      return true;
    },
  );
  assert.equal(redactSecret(`token=${secret}`, secret), 'token=[REDACTED]');
});

test('validateDirectActions enforces 0-based InteractEngine targeting and rejects legacy bare index', () => {
  assert.deepEqual(validateDirectActions({ type: 'tap', ref: 'e0', seq: 1 }), {
    type: 'tap',
    ref: 'e0',
    seq: 1,
  });
  assert.deepEqual(validateDirectActions({ type: 'tap', text: 'Search', index: 0 }), {
    type: 'tap',
    text: 'Search',
    index: 0,
  });
  assert.deepEqual(validateDirectActions({ type: 'tap', x: 100, y: 200 }), {
    type: 'tap',
    x: 100,
    y: 200,
  });
  assert.deepEqual(
    validateDirectActions({
      type: 'fill',
      selector: { desc: 'Search field', index: 0 },
      text: 'Wi-Fi',
    }),
    {
      type: 'fill',
      selector: { desc: 'Search field', index: 0 },
      text: 'Wi-Fi',
    },
  );

  assert.throws(() => validateDirectActions({ type: 'tap', index: 1 }), /bare index/i);
  assert.throws(() => validateDirectActions({ type: 'fill', index: 1, text: 'hi' }), /bare index/i);
  assert.throws(
    () =>
      validateDirectActions({
        type: 'fill',
        index: 0,
        selector: { text: 'Search' },
        text: 'hi',
      }),
    /Top-level fill\.index/i,
  );
  assert.throws(() => validateDirectActions({ type: 'tap', text: 'OK', index: -1 }), /0-based/i);
  assert.throws(() => validateDirectActions({ type: 'tap', ref: 'bad' }), /snapshot ref/i);
});

test('client routes all canonical endpoints and polls async tasks', async () => {
  let pollCount = 0;
  const { fetchFn, requests } = makeMockFetch((req) => {
    if (req.method === 'GET' && req.url.endsWith('/v1/devices')) {
      return { status: 200, body: { data: [{ id: 'dev_1', name: 'Pixel 9' }] } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/scrape')) {
      return { status: 202, body: { id: 'scr_1', status: 'processing' } };
    }
    if (req.method === 'GET' && req.url.endsWith('/v1/scrape/scr_1')) {
      pollCount += 1;
      return {
        status: 200,
        body: { id: 'scr_1', status: pollCount >= 2 ? 'completed' : 'processing', data: { markdown: '# About' } },
      };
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
      return { status: 200, body: { links: ['app://settings/general'] } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/interact')) {
      return { status: 202, body: { id: 'int_1' } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/interact/int_1')) {
      return { status: 202, body: { id: 'int_1', status: 'processing' } };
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
      return { status: 200, body: { id: 'agt_1', status: 'completed', data: 'done' } };
    }
    if (req.method === 'POST' && req.url.endsWith('/v1/sessions/agt_1/stop')) {
      return { status: 200, body: { status: 'stopped' } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });

  const client = new LusorClient({
    apiKey: 'lusor_sk_unit_test',
    fetchFn,
    sleepFn: async () => {},
  });

  const devices = await client.listPhones();
  assert.ok(Array.isArray(devices.data));

  const scraped = await client.scrape({ url: 'app://settings/general/about' });
  assert.equal(scraped.status, 'completed');

  const searched = await client.search({ query: 'coffee', app: 'tiktok' });
  assert.equal(searched.status, 'completed');

  const crawled = await client.crawl({ url: 'app://settings', limit: 3 });
  assert.equal(crawled.status, 'completed');

  const mapped = await client.map({ url: 'app://settings' });
  assert.deepEqual(mapped.links, ['app://settings/general']);

  const started = await client.interactStart({
    url: 'app://settings',
    direct: { type: 'state' },
  });
  assert.equal(started.status, 'completed');

  const continued = await client.interactContinue('int_1', {
    direct: { type: 'tap', ref: 'e0', seq: 1 },
  });
  assert.equal(continued.status, 'completed');

  const stoppedInteract = await client.interactStop('int_1');
  assert.equal(stoppedInteract.status, 'stopped');

  const agentResult = await client.agent({ prompt: 'Read battery percentage' });
  assert.equal(agentResult.data, 'done');

  const stoppedSession = await client.stopSession('agt_1');
  assert.equal(stoppedSession.status, 'stopped');

  await assert.rejects(
    () => client.interactStart({ direct: { type: 'tap', index: 1 } }),
    /bare index/i,
  );
  assert.equal(
    requests.some((r) => r.url.endsWith('/v1/interact') && JSON.stringify(r.body).includes('"index":1')),
    false,
  );
});

test('actions validate required fields and auth validator rejects malformed keys', async () => {
  const result = await lusorAuth.validate?.({ auth: 'bad key with spaces' });
  assert.equal(result?.valid, false);

  await assert.rejects(
    () =>
      interactAction.run({
        auth: 'lusor_sk_unit_test',
        propsValue: {
          operation: 'continue',
          taskId: undefined,
          url: undefined,
          app: undefined,
          prompt: undefined,
          code: undefined,
          direct: undefined,
          read: undefined,
          formats: undefined,
          freshLaunch: undefined,
          haltOnInterruption: undefined,
          device: undefined,
          workspaceId: undefined,
          wait: true,
          timeoutSeconds: undefined,
          baseUrl: undefined,
        },
      }),
    /taskId is required/i,
  );

  await assert.rejects(
    () =>
      agentAction.run({
        auth: 'lusor_sk_unit_test',
        propsValue: {
          operation: 'run',
          taskId: undefined,
          prompt: '',
          schema: undefined,
          maxCredits: undefined,
          read: undefined,
          device: undefined,
          workspaceId: undefined,
          wait: true,
          timeoutSeconds: undefined,
          baseUrl: undefined,
        },
      }),
    /prompt is required/i,
  );

  assert.equal(listPhonesAction.name, 'list_phones');
  assert.equal(scrapeAction.name, 'scrape');
  assert.equal(searchAction.name, 'search');
  assert.equal(crawlAction.name, 'crawl');
  assert.equal(mapAction.name, 'map');
});
