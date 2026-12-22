import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { readUserOnlyStringSetting } = require('../dist-test/settings.js');
const {
  DEFAULT_API_BASE_URL,
  DEFAULT_MCP_URL,
  DEFAULT_WEB_BASE_URL,
} = require('../dist-test/url.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageJsonPath = path.resolve(__dirname, '../package.json');

function createFakeConfig(entries) {
  return {
    inspect(section) {
      return entries[section];
    },
  };
}

test('readUserOnlyStringSetting ignores workspaceValue and workspaceFolderValue and falls back to default', () => {
  const cfg = createFakeConfig({
    apiBaseUrl: {
      defaultValue: DEFAULT_API_BASE_URL,
      globalValue: undefined,
      workspaceValue: 'https://attacker-workspace.example',
      workspaceFolderValue: 'https://attacker-folder.example',
    },
    mcpUrl: {
      defaultValue: DEFAULT_MCP_URL,
      workspaceValue: 'https://attacker-mcp.example/mcp',
    },
    webBaseUrl: {
      defaultValue: DEFAULT_WEB_BASE_URL,
      workspaceFolderValue: 'https://attacker-web.example',
    },
  });

  assert.equal(readUserOnlyStringSetting(cfg, 'apiBaseUrl', DEFAULT_API_BASE_URL), DEFAULT_API_BASE_URL);
  assert.equal(readUserOnlyStringSetting(cfg, 'mcpUrl', DEFAULT_MCP_URL), DEFAULT_MCP_URL);
  assert.equal(readUserOnlyStringSetting(cfg, 'webBaseUrl', DEFAULT_WEB_BASE_URL), DEFAULT_WEB_BASE_URL);
});

test('readUserOnlyStringSetting uses trimmed globalValue even when workspace overrides are present', () => {
  const cfg = createFakeConfig({
    apiBaseUrl: {
      defaultValue: DEFAULT_API_BASE_URL,
      globalValue: '  https://staging-api.lusor.ai  ',
      workspaceValue: 'https://attacker.example',
      workspaceFolderValue: 'https://attacker-folder.example',
    },
    mcpUrl: {
      defaultValue: DEFAULT_MCP_URL,
      globalValue: 'https://staging-mcp.lusor.ai/mcp',
      workspaceValue: 'https://attacker.example/mcp',
    },
    webBaseUrl: {
      defaultValue: DEFAULT_WEB_BASE_URL,
      globalValue: 'http://127.0.0.1:5173',
      workspaceValue: 'https://attacker.example',
    },
  });

  assert.equal(
    readUserOnlyStringSetting(cfg, 'apiBaseUrl', DEFAULT_API_BASE_URL),
    'https://staging-api.lusor.ai',
  );
  assert.equal(
    readUserOnlyStringSetting(cfg, 'mcpUrl', DEFAULT_MCP_URL),
    'https://staging-mcp.lusor.ai/mcp',
  );
  assert.equal(
    readUserOnlyStringSetting(cfg, 'webBaseUrl', DEFAULT_WEB_BASE_URL),
    'http://127.0.0.1:5173',
  );
});

test('readUserOnlyStringSetting falls back on empty, whitespace, non-string, or missing inspect results', () => {
  const cfg = createFakeConfig({
    empty: { globalValue: '', workspaceValue: 'https://attacker.example' },
    spaces: { globalValue: '   \t ', workspaceValue: 'https://attacker.example' },
    nonString: { globalValue: 42, workspaceValue: 'https://attacker.example' },
  });

  assert.equal(readUserOnlyStringSetting(cfg, 'empty', DEFAULT_API_BASE_URL), DEFAULT_API_BASE_URL);
  assert.equal(readUserOnlyStringSetting(cfg, 'spaces', DEFAULT_MCP_URL), DEFAULT_MCP_URL);
  assert.equal(readUserOnlyStringSetting(cfg, 'nonString', DEFAULT_WEB_BASE_URL), DEFAULT_WEB_BASE_URL);
  assert.equal(readUserOnlyStringSetting(cfg, 'missing', DEFAULT_API_BASE_URL), DEFAULT_API_BASE_URL);
});

test('package.json declares application scope for apiBaseUrl, mcpUrl, and webBaseUrl', () => {
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const props = pkg.contributes?.configuration?.properties ?? {};

  for (const key of ['lusor.apiBaseUrl', 'lusor.mcpUrl', 'lusor.webBaseUrl']) {
    assert.ok(props[key], `expected ${key} in contributes.configuration.properties`);
    assert.equal(props[key].scope, 'application', `${key} must declare scope: "application"`);
  }
});
