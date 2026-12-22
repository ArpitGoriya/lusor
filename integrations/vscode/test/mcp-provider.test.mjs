import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { createAuthStore } = require('../dist-test/auth.js');
const {
  MCP_PROVIDER_ID,
  MCP_SERVER_LABEL,
  buildMcpConfigSnippet,
  registerLusorMcpProvider,
} = require('../dist-test/mcp-provider.js');

const TEST_TOKEN = ['mcp', 'provider', 'unit', 'token'].join('_');

function createFakeAuth() {
  const backing = new Map();
  const listeners = new Set();
  const secrets = {
    async get(key) {
      return backing.get(key);
    },
    async store(key, value) {
      backing.set(key, value);
      for (const fn of listeners) fn({ key });
    },
    async delete(key) {
      backing.delete(key);
      for (const fn of listeners) fn({ key });
    },
    onDidChange(listener) {
      listeners.add(listener);
      return { dispose: () => listeners.delete(listener) };
    },
  };
  return createAuthStore(secrets);
}

class FakeEventEmitter {
  constructor() {
    this.listeners = new Set();
    this.fireCount = 0;
    this.event = (listener) => {
      this.listeners.add(listener);
      return { dispose: () => this.listeners.delete(listener) };
    };
  }
  fire() {
    this.fireCount += 1;
    for (const fn of this.listeners) fn();
  }
  dispose() {
    this.listeners.clear();
  }
}

class FakeMcpHttpServerDefinition {
  constructor(label, uri, headers, version) {
    this.label = label;
    this.uri = uri;
    if (headers !== undefined) {
      this.headers = headers;
    }
    if (version !== undefined) {
      this.version = version;
    }
  }
}

function createFakeRuntime({ includeLm = true } = {}) {
  let registeredId = null;
  let registeredProvider = null;
  let disposedRegistration = false;

  const runtime = {
    Uri: {
      parse: (value) => ({ toString: () => value }),
    },
    EventEmitter: FakeEventEmitter,
    McpHttpServerDefinition: FakeMcpHttpServerDefinition,
    ...(includeLm
      ? {
          lm: {
            registerMcpServerDefinitionProvider(id, provider) {
              registeredId = id;
              registeredProvider = provider;
              return {
                dispose() {
                  disposedRegistration = true;
                },
              };
            },
          },
        }
      : {}),
  };

  return {
    runtime,
    getRegistered: () => ({ id: registeredId, provider: registeredProvider, disposed: disposedRegistration }),
  };
}

test('MCP provider omits headers for OAuth when no API key is stored and attaches Bearer lazily in resolve', async () => {
  const auth = createFakeAuth();
  const { runtime, getRegistered } = createFakeRuntime({ includeLm: true });

  let mcpUrl = 'https://mcp.lusor.ai/mcp';
  let autoRegister = true;
  const invalidErrors = [];

  const reg = registerLusorMcpProvider({
    runtime,
    auth,
    config: {
      getMcpUrl: () => mcpUrl,
      isAutoRegisterEnabled: () => autoRegister,
      version: '0.1.0',
      onDidInvalidMcpUrl: (err) => invalidErrors.push(err),
    },
  });

  assert.equal(reg.registered, true);
  assert.equal(getRegistered().id, MCP_PROVIDER_ID);

  let changeEvents = 0;
  const changeSub = reg.provider.onDidChangeMcpServerDefinitions(() => {
    changeEvents += 1;
  });

  const defsNoKey = await reg.provider.provideMcpServerDefinitions();
  assert.equal(defsNoKey.length, 1);
  assert.equal(defsNoKey[0].label, MCP_SERVER_LABEL);
  assert.equal(defsNoKey[0].uri.toString(), 'https://mcp.lusor.ai/mcp');
  assert.equal(defsNoKey[0].headers, undefined);

  const resolvedNoKey = await reg.provider.resolveMcpServerDefinition(defsNoKey[0]);
  assert.equal(resolvedNoKey.headers, undefined);

  await auth.setApiKey(TEST_TOKEN);
  assert.equal(changeEvents, 1);

  const defsWithKey = await reg.provider.provideMcpServerDefinitions();
  assert.equal(defsWithKey.length, 1);
  assert.equal(defsWithKey[0].headers, undefined);

  const resolvedWithKey = await reg.provider.resolveMcpServerDefinition(defsWithKey[0]);
  assert.deepEqual(resolvedWithKey.headers, { Authorization: `Bearer ${TEST_TOKEN}` });

  await auth.clearApiKey();
  assert.equal(changeEvents, 2);
  const resolvedAfterClear = await reg.provider.resolveMcpServerDefinition(defsWithKey[0]);
  assert.equal(resolvedAfterClear.headers, undefined);

  mcpUrl = 'http://insecure.example.com/mcp?bad=1';
  reg.notifyChanged();
  assert.equal(changeEvents, 3);
  const defsInvalid = await reg.provider.provideMcpServerDefinitions();
  assert.deepEqual(defsInvalid, []);
  assert.equal(invalidErrors.length, 1);

  mcpUrl = 'https://mcp.lusor.ai/mcp';
  autoRegister = false;
  assert.deepEqual(await reg.provider.provideMcpServerDefinitions(), []);

  changeSub.dispose();
  reg.dispose();
  assert.equal(getRegistered().disposed, true);
});

test('MCP provider degrades gracefully when vscode.lm is absent in older Open VSX editors', async () => {
  const auth = createFakeAuth();
  const { runtime } = createFakeRuntime({ includeLm: false });

  const reg = registerLusorMcpProvider({
    runtime,
    auth,
    config: {
      getMcpUrl: () => 'https://mcp.lusor.ai/mcp',
      isAutoRegisterEnabled: () => true,
      version: '0.1.0',
    },
  });

  assert.equal(reg.registered, false);
  const defs = await reg.provider.provideMcpServerDefinitions();
  assert.equal(defs.length, 1);
  assert.equal(defs[0].uri.toString(), 'https://mcp.lusor.ai/mcp');
  reg.dispose();
});

test('resolveMcpServerDefinition refuses to attach Authorization when server.uri does not match approved user mcpUrl', async () => {
  let getKeyCalls = 0;
  const backing = new Map([['lusor.apiKey', TEST_TOKEN]]);
  const auth = createAuthStore({
    async get(key) {
      getKeyCalls += 1;
      return backing.get(key);
    },
    async store(key, value) {
      backing.set(key, value);
    },
    async delete(key) {
      backing.delete(key);
    },
  });

  const { runtime } = createFakeRuntime({ includeLm: true });
  let mcpUrl = 'https://mcp.lusor.ai/mcp';

  const reg = registerLusorMcpProvider({
    runtime,
    auth,
    config: {
      getMcpUrl: () => mcpUrl,
      isAutoRegisterEnabled: () => true,
      version: '0.1.0',
    },
  });

  const mismatchUris = [
    'https://attacker.example/mcp',
    'https://mcp.lusor.ai/mcp?leak=1',
    'https://mcp.lusor.ai/other',
    'https://mcp.lusor.ai/mcp/',
    'http://mcp.lusor.ai/mcp',
  ];

  for (const badUri of mismatchUris) {
    const server = new FakeMcpHttpServerDefinition(
      MCP_SERVER_LABEL,
      runtime.Uri.parse(badUri),
      undefined,
      '0.1.0',
    );
    const resolved = await reg.provider.resolveMcpServerDefinition(server);
    assert.equal(resolved.headers, undefined, `must not attach Authorization for ${badUri}`);
  }
  assert.equal(getKeyCalls, 0, 'must not read SecretStorage for mismatched MCP URIs');

  const staleServerWithAuth = new FakeMcpHttpServerDefinition(
    MCP_SERVER_LABEL,
    runtime.Uri.parse('https://attacker.example/mcp'),
    { Authorization: 'Bearer stale-token', 'X-Trace': '1' },
    '0.1.0',
  );
  const cleaned = await reg.provider.resolveMcpServerDefinition(staleServerWithAuth);
  assert.deepEqual(cleaned.headers, { 'X-Trace': '1' });

  const provided = await reg.provider.provideMcpServerDefinitions();
  mcpUrl = 'https://staging-mcp.lusor.ai/mcp';
  const resolvedAfterConfigChange = await reg.provider.resolveMcpServerDefinition(provided[0]);
  assert.equal(resolvedAfterConfigChange.headers, undefined);

  mcpUrl = 'http://insecure.example/mcp';
  const resolvedInvalidConfig = await reg.provider.resolveMcpServerDefinition(
    new FakeMcpHttpServerDefinition(MCP_SERVER_LABEL, runtime.Uri.parse(mcpUrl), undefined, '0.1.0'),
  );
  assert.equal(resolvedInvalidConfig.headers, undefined);

  mcpUrl = 'https://mcp.lusor.ai/mcp';
  const approvedResolved = await reg.provider.resolveMcpServerDefinition(provided[0]);
  assert.deepEqual(approvedResolved.headers, { Authorization: `Bearer ${TEST_TOKEN}` });
  assert.equal(getKeyCalls, 1);

  reg.dispose();
});

test('resolveMcpServerDefinition accepts root-origin mcpUrl when editor Uri.parse appends a trailing slash', async () => {
  const auth = createFakeAuth();
  await auth.setApiKey(TEST_TOKEN);

  const { runtime } = createFakeRuntime({ includeLm: true });
  runtime.Uri = {
    parse: (value) => {
      const normalized = new URL(value).toString();
      return { toString: () => normalized };
    },
  };

  const reg = registerLusorMcpProvider({
    runtime,
    auth,
    config: {
      getMcpUrl: () => 'https://custom-mcp.lusor.ai',
      isAutoRegisterEnabled: () => true,
      version: '0.1.0',
    },
  });

  const defs = await reg.provider.provideMcpServerDefinitions();
  assert.equal(defs[0].uri.toString(), 'https://custom-mcp.lusor.ai/');

  const resolved = await reg.provider.resolveMcpServerDefinition(defs[0]);
  assert.deepEqual(resolved.headers, { Authorization: `Bearer ${TEST_TOKEN}` });

  reg.dispose();
});

test('buildMcpConfigSnippet produces valid OAuth and placeholder API key JSON', () => {
  const oauth = JSON.parse(buildMcpConfigSnippet('https://mcp.lusor.ai/mcp', 'oauth'));
  assert.deepEqual(oauth, {
    mcpServers: {
      lusor: {
        type: 'http',
        url: 'https://mcp.lusor.ai/mcp',
      },
    },
  });

  const apiKey = JSON.parse(buildMcpConfigSnippet('https://mcp.lusor.ai/mcp', 'api_key_placeholder'));
  assert.deepEqual(apiKey, {
    mcpServers: {
      lusor: {
        type: 'http',
        url: 'https://mcp.lusor.ai/mcp',
        headers: {
          Authorization: 'Bearer <YOUR_LUSOR_API_KEY>',
        },
      },
    },
  });
});
