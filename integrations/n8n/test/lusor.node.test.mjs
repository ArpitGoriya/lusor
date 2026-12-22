import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const { LusorApi } = require('../dist/credentials/LusorApi.credentials.js');
const { Lusor } = require('../dist/nodes/Lusor/Lusor.node.js');
const {
	parseDirectActionsJson,
	validateDirectActionObject,
} = require('../dist/nodes/Lusor/interact-actions.js');
const {
	parseBaseUrl,
	redactSecret,
	sanitizeErrorPayload,
	validateBaseUrl,
} = require('../dist/nodes/Lusor/transport.js');

function createMockContext(opts) {
	const calls = [];
	const queue = [...(opts.responses ?? [])];
	const node = {
		id: 'lusor-test-node',
		name: 'Lusor',
		type: 'n8n-nodes-lusor.lusor',
		typeVersion: 1,
		position: [0, 0],
		parameters: {},
	};

	const ctx = {
		getInputData: () => [{ json: {} }],
		getNode: () => node,
		continueOnFail: () => Boolean(opts.continueOnFail),
		getCredentials: async (name) => {
			assert.equal(name, 'lusorApi');
			return (
				opts.credentials ?? {
					apiKey: ['unit', 'test', 'credential', 'token'].join('-'),
					baseUrl: 'https://api.lusor.ai',
				}
			);
		},
		getNodeParameter: (name, _index, fallback) => {
			if (name in opts.params) {
				return opts.params[name];
			}
			return fallback;
		},
		helpers: {
			httpRequestWithAuthentication: async function (credentialType, options) {
				const record = { credentialType, options };
				calls.push(record);
				if (queue.length === 0) {
					throw new Error(`Unexpected HTTP call #${calls.length}: ${options.method} ${options.url}`);
				}
				const next = queue.shift();
				if (typeof next === 'function') {
					return await next(record);
				}
				return next;
			},
		},
	};

	return { ctx, calls };
}

test('Verified Community Node compliance: metadata, credentials, zero runtime deps, no env/fs in dist', () => {
	const pkg = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));

	assert.equal(pkg.name, 'n8n-nodes-lusor');
	assert.equal(pkg.license, 'MIT');
	assert.ok(pkg.keywords.includes('n8n-community-node-package'));
	assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0);
	assert.equal(pkg.n8n.n8nNodesApiVersion, 1);
	assert.equal(pkg.n8n.strict, true);

	const node = new Lusor();
	assert.equal(node.description.name, 'lusor');
	assert.equal(node.description.usableAsTool, true);

	const creds = new LusorApi();
	assert.equal(creds.name, 'lusorApi');
	assert.equal(typeof creds.authenticate, 'function');
	assert.equal(creds.test.request.url, '/v1/me');
	assert.equal(creds.test.request.method, 'GET');

	const distDir = path.join(pkgRoot, 'dist');
	assert.ok(fs.existsSync(distDir), 'dist/ must exist before running tests');

	const walkJs = (dir) => {
		const files = [];
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) files.push(...walkJs(full));
			else if (entry.name.endsWith('.js')) files.push(full);
		}
		return files;
	};

	for (const file of walkJs(distDir)) {
		const source = fs.readFileSync(file, 'utf8');
		assert.doesNotMatch(source, /\bprocess\.env\b/, `${file} must not access process.env`);
		assert.doesNotMatch(source, /require\(['"](?:node:)?fs['"]\)/, `${file} must not import fs`);
	}
});

test('validateBaseUrl allows HTTPS and loopback HTTP only', () => {
	assert.equal(validateBaseUrl('https://api.lusor.ai/'), 'https://api.lusor.ai');
	assert.equal(validateBaseUrl('https://api.lusor.ai/@org'), 'https://api.lusor.ai/@org');
	assert.equal(validateBaseUrl('http://127.0.0.1:8787///'), 'http://127.0.0.1:8787');
	assert.equal(validateBaseUrl('http://localhost:8787'), 'http://localhost:8787');
	assert.equal(validateBaseUrl('http://[::1]:8787'), 'http://[::1]:8787');

	assert.throws(() => validateBaseUrl('http://api.lusor.ai'), /HTTPS/);
	assert.throws(() => validateBaseUrl('https://user:pass@api.lusor.ai'), /credentials/);
	assert.throws(() => validateBaseUrl('https://@api.lusor.ai'), /credentials/);
	assert.throws(() => validateBaseUrl('https://:@api.lusor.ai'), /credentials/);
	assert.throws(() => validateBaseUrl('https://api.lusor.ai?foo=bar'), /query/);
	assert.throws(() => validateBaseUrl('https://api.lusor.ai?'), /query/);
	assert.throws(() => validateBaseUrl('https://api.lusor.ai#'), /query/);
	assert.throws(() => validateBaseUrl(''), /non-empty/);
	assert.throws(() => validateBaseUrl('not-a-url'), /valid URL/);

	const emptyQuery = parseBaseUrl('https://api.lusor.ai?');
	assert.equal(emptyQuery.ok, false);
	assert.match(emptyQuery.error, /query parameters or fragments/);

	const emptyFragment = parseBaseUrl('https://api.lusor.ai#');
	assert.equal(emptyFragment.ok, false);
	assert.match(emptyFragment.error, /query parameters or fragments/);

	const emptyUserinfo = parseBaseUrl('https://@api.lusor.ai');
	assert.equal(emptyUserinfo.ok, false);
	assert.match(emptyUserinfo.error, /embedded credentials/);
});

test('LusorApi credential test path enforces HTTPS or loopback HTTP before attaching X-Api-Key', async () => {
	const creds = new LusorApi();
	const apiKey = ['unit', 'test', 'credential', 'token'].join('-');

	const allowedUrls = [
		['https://api.lusor.ai', 'https://api.lusor.ai'],
		['https://api.lusor.ai/', 'https://api.lusor.ai'],
		['http://localhost:8787', 'http://localhost:8787'],
		['http://127.0.0.1:8787/', 'http://127.0.0.1:8787'],
		['http://[::1]:8787', 'http://[::1]:8787'],
	];

	for (const [inputUrl, normalizedUrl] of allowedUrls) {
		const requestOptions = {
			...creds.test.request,
			baseURL: inputUrl,
		};
		const authenticated = await creds.authenticate(
			{ apiKey, baseUrl: inputUrl },
			requestOptions,
		);
		assert.equal(authenticated.baseURL, normalizedUrl);
		assert.equal(authenticated.url, '/v1/me');
		assert.equal(authenticated.disableFollowRedirect, true);
		assert.equal(authenticated.headers['X-Api-Key'], apiKey);
	}

	const callerEnabledRedirects = {
		...creds.test.request,
		baseURL: 'https://api.lusor.ai',
		disableFollowRedirect: false,
		headers: {},
	};
	const authenticatedNoRedirect = await creds.authenticate(
		{ apiKey, baseUrl: 'https://api.lusor.ai' },
		callerEnabledRedirects,
	);
	assert.equal(authenticatedNoRedirect.disableFollowRedirect, true);
	assert.equal(authenticatedNoRedirect.headers['X-Api-Key'], apiKey);

	const rejectedCases = [
		['http://api.lusor.ai', /HTTPS/],
		['http://10.0.0.1:8787', /HTTPS/],
		['http://example.com', /HTTPS/],
		['ftp://api.lusor.ai', /HTTPS/],
		['https://user:pass@api.lusor.ai', /embedded credentials/],
		['http://user:pass@localhost:8787', /embedded credentials/],
		['https://@api.lusor.ai', /embedded credentials/],
		['https://:@api.lusor.ai', /embedded credentials/],
		['https://api.lusor.ai?token=1', /query parameters or fragments/],
		['https://api.lusor.ai?', /query parameters or fragments/],
		['https://api.lusor.ai#fragment', /query parameters or fragments/],
		['https://api.lusor.ai#', /query parameters or fragments/],
		['not-a-url', /valid URL/],
	];

	for (const [badUrl, pattern] of rejectedCases) {
		const requestOptions = {
			...creds.test.request,
			baseURL: badUrl,
			headers: {},
		};
		await assert.rejects(
			() => creds.authenticate({ apiKey, baseUrl: badUrl }, requestOptions),
			pattern,
		);
		assert.equal(
			requestOptions.headers['X-Api-Key'],
			undefined,
			`X-Api-Key must not be attached for rejected baseUrl ${badUrl}`,
		);
	}

	const mismatchedTarget = {
		method: 'GET',
		url: 'http://api.lusor.ai/v1/me',
		headers: {},
	};
	await assert.rejects(
		() => creds.authenticate({ apiKey, baseUrl: 'https://api.lusor.ai' }, mismatchedTarget),
		/HTTPS/,
	);
	assert.equal(mismatchedTarget.headers['X-Api-Key'], undefined);

	const protocolRelativeCases = [
		['//evil.example.com/v1/me', /protocol-relative/],
		['\\\\evil.example.com/v1/me', /protocol-relative/],
		['/\\evil.example.com/v1/me', /origin must match/],
		['https://evil.example.com/v1/me', /origin must match/],
	];
	for (const [badTargetUrl, pattern] of protocolRelativeCases) {
		const targetOptions = {
			method: 'GET',
			baseURL: 'https://api.lusor.ai',
			url: badTargetUrl,
			headers: {},
		};
		await assert.rejects(
			() => creds.authenticate({ apiKey, baseUrl: 'https://api.lusor.ai' }, targetOptions),
			pattern,
		);
		assert.equal(
			targetOptions.headers['X-Api-Key'],
			undefined,
			`X-Api-Key must not be attached for rejected target url ${badTargetUrl}`,
		);
	}

	const emptyKeyOptions = {
		...creds.test.request,
		baseURL: 'https://api.lusor.ai',
		headers: {},
	};
	await assert.rejects(
		() => creds.authenticate({ apiKey: '   ', baseUrl: 'https://api.lusor.ai' }, emptyKeyOptions),
		/API key is required/,
	);
	assert.equal(emptyKeyOptions.headers['X-Api-Key'], undefined);
});

test('secret redaction strips API keys and sensitive headers from error output', async () => {
	const testToken = ['synthetic', 'credential', 'token', 'abc123'].join('_');
	assert.equal(
		redactSecret(`Request failed with key ${testToken} and X-Api-Key: ${testToken}`, testToken),
		'Request failed with key [REDACTED] and X-Api-Key: [REDACTED]',
	);

	const sanitized = sanitizeErrorPayload(
		{
			message: `Unauthorized for ${testToken}`,
			headers: {
				'X-Api-Key': testToken,
				Authorization: `Bearer ${testToken}`,
				'x-request-id': 'req_1',
			},
		},
		testToken,
	);
	assert.equal(sanitized.message, 'Unauthorized for [REDACTED]');
	assert.equal(sanitized.headers['X-Api-Key'], '[REDACTED]');
	assert.equal(sanitized.headers.Authorization, '[REDACTED]');
	assert.equal(sanitized.headers['x-request-id'], 'req_1');

	const node = new Lusor();
	const { ctx } = createMockContext({
		params: { resource: 'map', operation: 'map', url: 'app://settings', additionalFields: {} },
		credentials: { apiKey: testToken, baseUrl: 'https://api.lusor.ai' },
		continueOnFail: true,
		responses: [
			() => {
				throw new Error(`401 Unauthorized: rejected key ${testToken}`);
			},
		],
	});

	const [output] = await node.execute.call(ctx);
	assert.equal(output.length, 1);
	assert.deepEqual(output[0].pairedItem, { item: 0 });
	const errorText = String(output[0].json.error);
	assert.ok(!errorText.includes(testToken));
	assert.ok(errorText.includes('[REDACTED]'));
});

test('Scrape: starts task, polls to completion, handles terminal failure, and supports getStatus', async () => {
	const node = new Lusor();
	const { ctx, calls } = createMockContext({
		params: {
			resource: 'scrape',
			operation: 'scrape',
			url: 'app://settings/general/about',
			formats: ['markdown', 'json', 'screenshotFullPage'],
			jsonSchema: '{"type":"object","properties":{"version":{"type":"string"}}}',
			jsonPrompt: 'Read OS version',
			waitForCompletion: true,
			additionalFields: {
				maxScreens: 3,
				freshLaunch: true,
				read: 'hybrid',
				pollIntervalSeconds: 1,
				timeoutSeconds: 10,
			},
		},
		responses: [
			{ id: 'task_scrape_1' },
			{ status: 'processing', error: null },
			{
				status: 'completed',
				markdown: '# About\n- **Version**: 18.2',
				json: { version: '18.2' },
				screenshots: ['https://cdn.example/1.png'],
				metadata: { scrapeId: 'task_scrape_1', screensRead: 1, reachedEnd: true },
				error: null,
			},
		],
	});

	const [output] = await node.execute.call(ctx);
	assert.equal(calls.length, 3);
	assert.equal(calls[0].options.method, 'POST');
	assert.equal(calls[0].options.url, 'https://api.lusor.ai/v1/scrape');
	assert.equal(calls[0].options.disableFollowRedirect, true);
	assert.deepEqual(calls[0].options.body, {
		url: 'app://settings/general/about',
		formats: [
			'markdown',
			{
				type: 'json',
				schema: { type: 'object', properties: { version: { type: 'string' } } },
				prompt: 'Read OS version',
			},
			{ type: 'screenshot', fullPage: true },
		],
		maxScreens: 3,
		freshLaunch: true,
		read: 'hybrid',
	});
	assert.equal(calls[1].options.url, 'https://api.lusor.ai/v1/scrape/task_scrape_1');
	assert.equal(output[0].json.id, 'task_scrape_1');
	assert.equal(output[0].json.status, 'completed');

	const failRun = createMockContext({
		params: {
			resource: 'scrape',
			operation: 'scrape',
			url: 'app://unknownapp',
			formats: ['markdown'],
			waitForCompletion: true,
			additionalFields: { pollIntervalSeconds: 1, timeoutSeconds: 10 },
		},
		responses: [
			{ id: 'task_scrape_fail' },
			{ status: 'failed', error: 'unknown_app: unknownapp is not recognized' },
		],
	});
	await assert.rejects(() => node.execute.call(failRun.ctx), /unknown_app/);

	const statusRun = createMockContext({
		params: {
			resource: 'scrape',
			operation: 'getStatus',
			taskId: 'task_scrape_1',
			options: { workspaceId: '550e8400-e29b-41d4-a716-446655440000' },
		},
		responses: [{ status: 'completed', markdown: '# About', error: null }],
	});
	const [statusOut] = await node.execute.call(statusRun.ctx);
	assert.equal(statusRun.calls[0].options.method, 'GET');
	assert.equal(statusRun.calls[0].options.url, 'https://api.lusor.ai/v1/scrape/task_scrape_1');
	assert.deepEqual(statusRun.calls[0].options.qs, {
		workspaceId: '550e8400-e29b-41d4-a716-446655440000',
	});
	assert.equal(statusOut[0].json.status, 'completed');
});

test('Search: starts video search, polls to completion, and handles custom app ID', async () => {
	const node = new Lusor();
	const { ctx, calls } = createMockContext({
		params: {
			resource: 'search',
			operation: 'search',
			query: 'matcha latte',
			searchApp: 'custom',
			customSearchApp: 'com.zhiliaoapp.musically',
			searchLimit: 5,
			waitForCompletion: true,
			additionalFields: {
				maxSecondsPerVideo: 45,
				captureCaptions: true,
				pollIntervalSeconds: 1,
				timeoutSeconds: 10,
			},
		},
		responses: [
			{ id: 'task_search_1' },
			{
				status: 'completed',
				videos: [{ caption: 'Iced matcha recipe' }],
				error: null,
			},
		],
	});

	const [output] = await node.execute.call(ctx);
	assert.equal(calls[0].options.method, 'POST');
	assert.equal(calls[0].options.url, 'https://api.lusor.ai/v1/search');
	assert.deepEqual(calls[0].options.body, {
		query: 'matcha latte',
		app: 'com.zhiliaoapp.musically',
		format: 'video',
		limit: 5,
		maxSecondsPerVideo: 45,
		captureCaptions: true,
	});
	assert.equal(calls[1].options.url, 'https://api.lusor.ai/v1/search/task_search_1');
	assert.equal(output[0].json.status, 'completed');
});

test('Crawl: starts crawl with path filters, polls, and fetches crawl errors', async () => {
	const node = new Lusor();
	const { ctx, calls } = createMockContext({
		params: {
			resource: 'crawl',
			operation: 'crawl',
			url: 'app://settings/general',
			crawlLimit: 8,
			waitForCompletion: true,
			additionalFields: {
				maxDiscoveryDepth: 1,
				includePaths: '/general/.*',
				excludePaths: 'shut-down, transfer-or-reset.*',
				crawlFormat: 'markdown',
				haltOnInterruption: true,
				pollIntervalSeconds: 1,
				timeoutSeconds: 10,
			},
		},
		responses: [
			{ id: 'task_crawl_1' },
			{ status: 'scraping', completed: 2, total: 2, data: [], error: null },
			{
				success: true,
				status: 'completed',
				completed: 3,
				total: 3,
				data: [{ markdown: '# General' }],
				error: null,
			},
		],
	});

	const [output] = await node.execute.call(ctx);
	assert.equal(calls[0].options.url, 'https://api.lusor.ai/v1/crawl');
	assert.deepEqual(calls[0].options.body, {
		url: 'app://settings/general',
		limit: 8,
		maxDiscoveryDepth: 1,
		haltOnInterruption: true,
		includePaths: ['/general/.*'],
		excludePaths: ['shut-down', 'transfer-or-reset.*'],
		scrapeOptions: { formats: ['markdown'] },
	});
	assert.equal(output[0].json.completed, 3);

	const errorsRun = createMockContext({
		params: { resource: 'crawl', operation: 'getErrors', taskId: 'task_crawl_1', options: {} },
		responses: [{ errors: [{ url: 'app://settings/general/reset', error: 'needs_help' }] }],
	});
	const [errorsOut] = await node.execute.call(errorsRun.ctx);
	assert.equal(errorsRun.calls[0].options.url, 'https://api.lusor.ai/v1/crawl/task_crawl_1/errors');
	assert.equal(Array.isArray(errorsOut[0].json.errors), true);
});

test('Map: sends synchronous POST /v1/map', async () => {
	const node = new Lusor();
	const { ctx, calls } = createMockContext({
		params: {
			resource: 'map',
			operation: 'map',
			url: 'app://settings',
			additionalFields: { search: 'battery', limit: 20, device: 'dev_1' },
		},
		responses: [{ success: true, links: ['app://settings/battery'], coverage: 'partial' }],
	});

	const [output] = await node.execute.call(ctx);
	assert.equal(calls.length, 1);
	assert.equal(calls[0].options.method, 'POST');
	assert.equal(calls[0].options.url, 'https://api.lusor.ai/v1/map');
	assert.deepEqual(calls[0].options.body, {
		url: 'app://settings',
		search: 'battery',
		limit: 20,
		device: 'dev_1',
	});
	assert.deepEqual(output[0].json.links, ['app://settings/battery']);
});

test('Interact: 0-based direct refs, selectors, continue stale_ref recovery, getState, and stop', async () => {
	const node = new Lusor();

	const directStart = createMockContext({
		params: {
			resource: 'interact',
			operation: 'start',
			turnMode: 'direct',
			interactUrl: '',
			directInputMode: 'builder',
			directActionType: 'tap',
			targetMode: 'ref',
			targetRef: 'e0',
			targetSeq: 2,
			interactWaitForCompletion: true,
			additionalFields: { stealth: true, pollIntervalSeconds: 1, timeoutSeconds: 10 },
		},
		responses: [
			{ id: 'task_interact_1' },
			{ success: true, status: 'completed', output: '{"ok":true}', error: null },
		],
	});
	const [startOut] = await node.execute.call(directStart.ctx);
	assert.equal(directStart.calls[0].options.url, 'https://api.lusor.ai/v1/interact');
	assert.deepEqual(directStart.calls[0].options.body, {
		direct: { type: 'tap', ref: 'e0', seq: 2, stealth: true },
	});
	assert.equal(startOut[0].json.id, 'task_interact_1');

	const continueRun = createMockContext({
		params: {
			resource: 'interact',
			operation: 'continue',
			taskId: 'task_interact_1',
			turnMode: 'direct',
			directInputMode: 'builder',
			directActionType: 'fill',
			fillTargetMode: 'text',
			fillSelectorValue: 'Search',
			matchIndex: 0,
			actionText: 'coffee',
			clearField: true,
			interactWaitForCompletion: true,
			additionalFields: { pollIntervalSeconds: 1, timeoutSeconds: 10 },
		},
		responses: [
			{ id: 'task_interact_1' },
			{
				success: false,
				status: 'failed',
				error: 'stale_ref: snapshot seq 2 is outdated',
				output: '{"screen":{"seq":3,"elements":[{"ref":"e0","text":"Search"}]}}',
			},
		],
	});
	const [continueOut] = await node.execute.call(continueRun.ctx);
	assert.equal(continueRun.calls[0].options.url, 'https://api.lusor.ai/v1/interact/task_interact_1');
	assert.deepEqual(continueRun.calls[0].options.body, {
		direct: {
			type: 'fill',
			selector: { text: 'Search', index: 0 },
			text: 'coffee',
			clear: true,
		},
	});
	assert.equal(continueOut[0].json.error, 'stale_ref: snapshot seq 2 is outdated');

	const stateRun = createMockContext({
		params: { resource: 'interact', operation: 'getState', taskId: 'task_interact_1', options: {} },
		responses: [{ success: true, status: 'completed', output: '{"seq":3}', error: null }],
	});
	const [stateOut] = await node.execute.call(stateRun.ctx);
	assert.equal(stateRun.calls[0].options.url, 'https://api.lusor.ai/v1/interact/task_interact_1');
	assert.equal(stateOut[0].json.status, 'completed');

	const stopRun = createMockContext({
		params: { resource: 'interact', operation: 'stop', taskId: 'task_interact_1', options: {} },
		responses: [{ success: true, id: 'task_interact_1', status: 'cancelled' }],
	});
	const [stopOut] = await node.execute.call(stopRun.ctx);
	assert.equal(stopRun.calls[0].options.method, 'POST');
	assert.equal(stopRun.calls[0].options.url, 'https://api.lusor.ai/v1/interact/task_interact_1/stop');
	assert.equal(stopOut[0].json.success, true);
});

test('Interact direct validator enforces 0-based refs and rejects legacy bare-index taps', () => {
	assert.deepEqual(validateDirectActionObject({ type: 'tap', ref: 'e0', seq: 0 }), {
		type: 'tap',
		ref: 'e0',
		seq: 0,
	});
	assert.deepEqual(validateDirectActionObject({ type: 'tap', text: 'Next', index: 0 }), {
		type: 'tap',
		text: 'Next',
		index: 0,
	});
	assert.throws(
		() => validateDirectActionObject({ type: 'tap', index: 1 }),
		/bare index tap targeting is not supported/,
	);
	assert.throws(
		() => validateDirectActionObject({ type: 'tap', ref: 'bad-ref' }),
		/Invalid snapshot ref/,
	);

	const { ctx } = createMockContext({ params: {} });
	assert.throws(
		() => parseDirectActionsJson(ctx, 0, '[{"type":"tap","index":1}]'),
		/bare index tap targeting is not supported/,
	);
});

test('Agent: runs task with schema, stops polling on awaiting_human, and stops via /v1/sessions/{id}/stop', async () => {
	const node = new Lusor();
	const runMock = createMockContext({
		params: {
			resource: 'agent',
			operation: 'run',
			agentPrompt: 'Check device version',
			waitForCompletion: true,
			additionalFields: {
				schema: '{"type":"object","properties":{"os":{"type":"string"}}}',
				maxCredits: 500,
				read: 'hybrid',
				pollIntervalSeconds: 1,
				timeoutSeconds: 10,
			},
		},
		responses: [
			{ id: 'task_agent_1' },
			{ success: true, status: 'awaiting_human', error: null },
		],
	});
	const [runOut] = await node.execute.call(runMock.ctx);
	assert.equal(runMock.calls[0].options.url, 'https://api.lusor.ai/v1/agent');
	assert.deepEqual(runMock.calls[0].options.body, {
		prompt: 'Check device version',
		schema: { type: 'object', properties: { os: { type: 'string' } } },
		maxCredits: 500,
		read: 'hybrid',
	});
	assert.equal(runOut[0].json.status, 'awaiting_human');

	const statusMock = createMockContext({
		params: { resource: 'agent', operation: 'getStatus', taskId: 'task_agent_1', options: {} },
		responses: [{ success: true, status: 'completed', data: { os: '18.2' }, error: null }],
	});
	const [statusOut] = await node.execute.call(statusMock.ctx);
	assert.equal(statusMock.calls[0].options.url, 'https://api.lusor.ai/v1/agent/task_agent_1');
	assert.equal(statusOut[0].json.status, 'completed');

	const stopMock = createMockContext({
		params: {
			resource: 'agent',
			operation: 'stop',
			taskId: 'task_agent_1',
			options: { workspaceId: '550e8400-e29b-41d4-a716-446655440000' },
		},
		responses: [{ stopped: true }],
	});
	const [stopOut] = await node.execute.call(stopMock.ctx);
	assert.equal(stopMock.calls[0].options.method, 'POST');
	assert.equal(stopMock.calls[0].options.url, 'https://api.lusor.ai/v1/sessions/task_agent_1/stop');
	assert.deepEqual(stopMock.calls[0].options.body, {
		workspaceId: '550e8400-e29b-41d4-a716-446655440000',
	});
	assert.equal(stopOut[0].json.stopped, true);
});

test('Device: lists workspace devices and gets single device by ID', async () => {
	const node = new Lusor();
	const devicesResponse = {
		data: [
			{ id: 'dev_ios_1', name: 'Office iPhone', platform: 'ios', status: 'online' },
			{ id: 'dev_android_2', name: 'Cloud Android', platform: 'android', status: 'online' },
		],
	};

	const listRun = createMockContext({
		params: { resource: 'device', operation: 'list', options: {} },
		responses: [devicesResponse],
	});
	const [listOut] = await node.execute.call(listRun.ctx);
	assert.equal(listRun.calls[0].options.url, 'https://api.lusor.ai/v1/devices');
	assert.equal(listOut.length, 2);
	assert.equal(listOut[0].json.id, 'dev_ios_1');
	assert.equal(listOut[1].json.id, 'dev_android_2');

	const getRun = createMockContext({
		params: { resource: 'device', operation: 'get', deviceId: 'dev_android_2', options: {} },
		responses: [devicesResponse],
	});
	const [getOut] = await node.execute.call(getRun.ctx);
	assert.equal(getOut.length, 1);
	assert.equal(getOut[0].json.name, 'Cloud Android');

	const missingRun = createMockContext({
		params: { resource: 'device', operation: 'get', deviceId: 'dev_missing', options: {} },
		responses: [devicesResponse],
	});
	await assert.rejects(() => node.execute.call(missingRun.ctx), /not found/);
});
