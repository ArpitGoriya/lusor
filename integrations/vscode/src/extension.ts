import * as vscode from 'vscode';
import { LusorApiClient } from './api';
import { createAuthStore, type AuthStore } from './auth';
import { DeviceTreeItem, DevicesTreeDataProvider } from './devices-tree';
import { LiveViewPanelManager } from './live-view-panel';
import {
  buildMcpConfigSnippet,
  registerLusorMcpProvider,
  type DisposableLike,
  type McpHttpServerDefinitionConstructor,
  type McpServerDefinitionProviderLike,
  type VscodeMcpRuntime,
} from './mcp-provider';
import { readUserOnlyStringSetting, type InspectableConfiguration } from './settings';
import {
  deviceCategoryLabel,
  deviceDisplayName,
  deviceStatusLabel,
  deviceStatusOf,
  type LusorDevice,
} from './types';
import {
  DEFAULT_API_BASE_URL,
  DEFAULT_MCP_URL,
  DEFAULT_WEB_BASE_URL,
  parseApiBaseUrl,
  parseWebBaseUrl,
  validateApiKey,
} from './url';

export { readUserOnlyStringSetting, type InspectableConfiguration };

interface LusorExtensionConfig {
  readonly apiBaseUrl: string;
  readonly mcpUrl: string;
  readonly webBaseUrl: string;
  readonly defaultWorkspaceId: string;
  readonly autoRegisterMcp: boolean;
}

function readConfig(): LusorExtensionConfig {
  const cfg = vscode.workspace.getConfiguration('lusor');
  return {
    apiBaseUrl: readUserOnlyStringSetting(cfg, 'apiBaseUrl', DEFAULT_API_BASE_URL),
    mcpUrl: readUserOnlyStringSetting(cfg, 'mcpUrl', DEFAULT_MCP_URL),
    webBaseUrl: readUserOnlyStringSetting(cfg, 'webBaseUrl', DEFAULT_WEB_BASE_URL),
    defaultWorkspaceId: (cfg.get<string>('defaultWorkspaceId', '') || '').trim(),
    autoRegisterMcp: cfg.get<boolean>('autoRegisterMcp', true),
  };
}

function setContextKey(key: string, value: boolean): void {
  void vscode.commands.executeCommand('setContext', key, value);
}

async function createClientFromAuth(auth: AuthStore): Promise<LusorApiClient | null> {
  const apiKey = await auth.getApiKey();
  if (!apiKey) return null;
  const cfg = readConfig();
  const parsedApi = parseApiBaseUrl(cfg.apiBaseUrl);
  if (!parsedApi.ok) {
    void vscode.window.showErrorMessage(`Invalid Lusor API Base URL: ${parsedApi.error}`);
    return null;
  }
  const parsedWeb = parseWebBaseUrl(cfg.webBaseUrl);
  if (!parsedWeb.ok) {
    void vscode.window.showErrorMessage(`Invalid Lusor Web Base URL: ${parsedWeb.error}`);
    return null;
  }
  return new LusorApiClient({
    apiKey,
    apiBaseUrl: parsedApi.url,
    webBaseUrl: parsedWeb.url,
  });
}

async function resolveDeviceArgument(
  arg: unknown,
  provider: DevicesTreeDataProvider,
  getClient: () => Promise<LusorApiClient | null>,
  placeholder: string,
): Promise<LusorDevice | null> {
  if (arg instanceof DeviceTreeItem) {
    return arg.device;
  }

  let devices = provider.getCachedDevices();
  if (devices.length === 0) {
    const client = await getClient();
    if (!client) {
      void vscode.window.showWarningMessage(
        'Set your Lusor API key first (Lusor: Set API Key).',
      );
      return null;
    }
    devices = await client.listDevices(readConfig().defaultWorkspaceId || undefined);
  }

  if (devices.length === 0) {
    void vscode.window.showInformationMessage(
      'No phones found in your Lusor workspace.',
    );
    return null;
  }

  const picked = await vscode.window.showQuickPick(
    devices.map((device) => ({
      label: deviceDisplayName(device),
      description: `${deviceCategoryLabel(device)} · ${deviceStatusLabel(deviceStatusOf(device))}`,
      detail: device.id,
      device,
    })),
    { placeHolder: placeholder },
  );
  return picked?.device ?? null;
}

function buildVscodeMcpRuntime(): VscodeMcpRuntime {
  const rawLm: unknown = Reflect.get(vscode, 'lm');
  const rawRegister: unknown =
    typeof rawLm === 'object' && rawLm !== null
      ? Reflect.get(rawLm, 'registerMcpServerDefinitionProvider')
      : undefined;
  const rawCtor: unknown = Reflect.get(vscode, 'McpHttpServerDefinition');

  const lm =
    typeof rawLm === 'object' && rawLm !== null && typeof rawRegister === 'function'
      ? {
          registerMcpServerDefinitionProvider(
            id: string,
            provider: McpServerDefinitionProviderLike,
          ): DisposableLike {
            const result: unknown = Reflect.apply(rawRegister, rawLm, [id, provider]);
            if (
              typeof result === 'object' &&
              result !== null &&
              typeof Reflect.get(result, 'dispose') === 'function'
            ) {
              return {
                dispose(): void {
                  Reflect.apply(Reflect.get(result, 'dispose'), result, []);
                },
              };
            }
            return { dispose(): void {} };
          },
        }
      : undefined;

  const ctor: McpHttpServerDefinitionConstructor | undefined =
    typeof rawCtor === 'function'
      ? (rawCtor as McpHttpServerDefinitionConstructor)
      : undefined;

  return {
    lm,
    McpHttpServerDefinition: ctor,
    Uri: vscode.Uri,
    EventEmitter: class {
      private readonly inner = new vscode.EventEmitter<void>();
      readonly event = this.inner.event;
      fire(): void {
        this.inner.fire();
      }
      dispose(): void {
        this.inner.dispose();
      }
    },
  };
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const auth = createAuthStore(context.secrets);
  const extensionVersion =
    typeof context.extension.packageJSON?.version === 'string'
      ? context.extension.packageJSON.version
      : '0.1.0';

  const getClient = (): Promise<LusorApiClient | null> => createClientFromAuth(auth);
  const getWorkspaceId = (): string | undefined => {
    const value = readConfig().defaultWorkspaceId;
    return value.length > 0 ? value : undefined;
  };

  const syncAuthContext = async (): Promise<void> => {
    const hasKey = await auth.hasApiKey();
    setContextKey('lusor.hasApiKey', hasKey);
    if (!hasKey) {
      setContextKey('lusor.noDevices', false);
    }
  };
  await syncAuthContext();

  const devicesProvider = new DevicesTreeDataProvider(
    getClient,
    getWorkspaceId,
    ({ hasApiKey, deviceCount }) => {
      setContextKey('lusor.hasApiKey', hasApiKey);
      setContextKey('lusor.noDevices', hasApiKey && deviceCount === 0);
    },
  );

  const treeView = vscode.window.createTreeView('lusor.devices', {
    treeDataProvider: devicesProvider,
    showCollapseAll: false,
  });

  const liveViewPanels = new LiveViewPanelManager({
    getClient,
    getWorkspaceId,
    getWebBaseUrl: () => readConfig().webBaseUrl,
    onDevicesChanged: () => devicesProvider.refresh(),
  });

  const mcpRegistration = registerLusorMcpProvider({
    runtime: buildVscodeMcpRuntime(),
    auth,
    config: {
      getMcpUrl: () => readConfig().mcpUrl,
      isAutoRegisterEnabled: () => readConfig().autoRegisterMcp,
      version: extensionVersion,
      onDidInvalidMcpUrl: (error) => {
        void vscode.window.showWarningMessage(`Lusor MCP registration skipped: ${error}`);
      },
    },
  });

  const authSub = auth.onDidChange(() => {
    void syncAuthContext().then(() => devicesProvider.refresh());
  });

  const configSub = vscode.workspace.onDidChangeConfiguration((event) => {
    if (
      event.affectsConfiguration('lusor.mcpUrl') ||
      event.affectsConfiguration('lusor.autoRegisterMcp')
    ) {
      mcpRegistration.notifyChanged();
    }
    if (
      event.affectsConfiguration('lusor.apiBaseUrl') ||
      event.affectsConfiguration('lusor.defaultWorkspaceId')
    ) {
      devicesProvider.refresh();
    }
  });

  const registerCommand = (
    id: string,
    handler: (...args: unknown[]) => unknown,
  ): vscode.Disposable => vscode.commands.registerCommand(id, handler);

  context.subscriptions.push(
    treeView,
    devicesProvider,
    mcpRegistration,
    authSub,
    configSub,
    { dispose: () => liveViewPanels.disposeAll() },

    registerCommand('lusor.setApiKey', async () => {
      const input = await vscode.window.showInputBox({
        title: 'Set Lusor API Key',
        prompt: 'Enter your workspace API key from app.lusor.ai (stored securely in editor SecretStorage).',
        password: true,
        ignoreFocusOut: true,
        validateInput: (value) => {
          try {
            validateApiKey(value);
            return null;
          } catch (err) {
            return err instanceof Error ? err.message : 'Invalid API key.';
          }
        },
      });
      if (input === undefined) return;
      try {
        await auth.setApiKey(input);
        await syncAuthContext();
        devicesProvider.refresh();
        void vscode.window.showInformationMessage('Lusor API key saved in SecretStorage.');
      } catch (err) {
        void vscode.window.showErrorMessage(
          err instanceof Error ? err.message : 'Could not save Lusor API key.',
        );
      }
    }),

    registerCommand('lusor.clearApiKey', async () => {
      await auth.clearApiKey();
      liveViewPanels.disposeAll();
      await syncAuthContext();
      devicesProvider.refresh();
      void vscode.window.showInformationMessage('Lusor API key cleared from SecretStorage.');
    }),

    registerCommand('lusor.refreshDevices', () => {
      devicesProvider.refresh();
    }),

    registerCommand('lusor.openLiveView', async (arg?: unknown) => {
      const device = await resolveDeviceArgument(
        arg,
        devicesProvider,
        getClient,
        'Select a Lusor phone to open Live View',
      );
      if (!device) return;
      liveViewPanels.open(device);
    }),

    registerCommand('lusor.resumeDevice', async (arg?: unknown) => {
      const device = await resolveDeviceArgument(
        arg,
        devicesProvider,
        getClient,
        'Select a Cloud Phone to start or resume',
      );
      if (!device) return;
      const client = await getClient();
      if (!client) return;
      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: `Starting ${deviceDisplayName(device)}…`,
          },
          async () => {
            const workspaceId = await client.resolveWorkspaceId(getWorkspaceId());
            await client.resumeDevice(workspaceId, device.id);
          },
        );
        devicesProvider.refresh();
        void vscode.window.showInformationMessage(`${deviceDisplayName(device)} is running.`);
      } catch (err) {
        void vscode.window.showErrorMessage(
          err instanceof Error ? err.message : 'Could not start Cloud Phone.',
        );
      }
    }),

    registerCommand('lusor.pauseDevice', async (arg?: unknown) => {
      const device = await resolveDeviceArgument(
        arg,
        devicesProvider,
        getClient,
        'Select a Cloud Phone to pause',
      );
      if (!device) return;
      const client = await getClient();
      if (!client) return;
      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: `Pausing ${deviceDisplayName(device)}…`,
          },
          async () => {
            const workspaceId = await client.resolveWorkspaceId(getWorkspaceId());
            await client.pauseDevice(workspaceId, device.id);
          },
        );
        devicesProvider.refresh();
        void vscode.window.showInformationMessage(`${deviceDisplayName(device)} paused.`);
      } catch (err) {
        void vscode.window.showErrorMessage(
          err instanceof Error ? err.message : 'Could not pause Cloud Phone.',
        );
      }
    }),

    registerCommand('lusor.restartDevice', async (arg?: unknown) => {
      const device = await resolveDeviceArgument(
        arg,
        devicesProvider,
        getClient,
        'Select a phone to restart',
      );
      if (!device) return;
      const confirm = await vscode.window.showWarningMessage(
        `Restart "${deviceDisplayName(device)}"? Any active session on this phone may be interrupted.`,
        { modal: true },
        'Restart',
      );
      if (confirm !== 'Restart') return;
      const client = await getClient();
      if (!client) return;
      try {
        const workspaceId = await client.resolveWorkspaceId(getWorkspaceId());
        await client.restartDevice(workspaceId, device.id);
        devicesProvider.refresh();
        void vscode.window.showInformationMessage(`Restart requested for ${deviceDisplayName(device)}.`);
      } catch (err) {
        void vscode.window.showErrorMessage(
          err instanceof Error ? err.message : 'Could not restart phone.',
        );
      }
    }),

    registerCommand('lusor.copyDeviceId', async (arg?: unknown) => {
      const device = await resolveDeviceArgument(
        arg,
        devicesProvider,
        getClient,
        'Select a phone to copy its Device ID',
      );
      if (!device) return;
      await vscode.env.clipboard.writeText(device.id);
      void vscode.window.showInformationMessage(`Copied device ID: ${device.id}`);
    }),

    registerCommand('lusor.copyInstalledAppRef', async (arg?: unknown) => {
      const device = await resolveDeviceArgument(
        arg,
        devicesProvider,
        getClient,
        'Select a phone to list installed apps',
      );
      if (!device) return;
      const client = await getClient();
      if (!client) return;
      try {
        const result = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: `Loading installed apps on ${deviceDisplayName(device)}…`,
          },
          async () => {
            const workspaceId = await client.resolveWorkspaceId(getWorkspaceId());
            return client.listApps(workspaceId, device.id);
          },
        );
        if (result.unsupported) {
          void vscode.window.showWarningMessage(
            result.note ?? 'This phone cannot list installed apps yet.',
          );
          return;
        }
        if (result.apps.length === 0) {
          void vscode.window.showInformationMessage('No user-installed apps reported on this phone.');
          return;
        }
        const picked = await vscode.window.showQuickPick(
          result.apps.map((app) => ({
            label: app.name ? `${app.name} (${app.package})` : app.package,
            description: app.version ? `v${app.version}` : undefined,
            detail: `app://${app.package}`,
            appRef: `app://${app.package}`,
            packageId: app.package,
          })),
          { placeHolder: `Pick an app on ${deviceDisplayName(device)} to copy its app:// reference` },
        );
        if (!picked) return;
        await vscode.env.clipboard.writeText(picked.appRef);
        void vscode.window.showInformationMessage(`Copied ${picked.appRef}`);
      } catch (err) {
        void vscode.window.showErrorMessage(
          err instanceof Error ? err.message : 'Could not load installed apps.',
        );
      }
    }),

    registerCommand('lusor.openDashboard', async () => {
      const parsed = parseWebBaseUrl(readConfig().webBaseUrl);
      const url = parsed.ok ? parsed.url : DEFAULT_WEB_BASE_URL;
      await vscode.env.openExternal(vscode.Uri.parse(url));
    }),

    registerCommand('lusor.copyMcpConfig', async () => {
      const picked = await vscode.window.showQuickPick(
        [
          {
            label: 'OAuth (Recommended, zero key management)',
            description: 'Uses native OAuth 2.1 + PKCE sign-in on first connect',
            mode: 'oauth' as const,
          },
          {
            label: 'API Key Template (26 tools, includes cloud phone management)',
            description: 'Copies a template with a placeholder token. Never copies your saved secret.',
            mode: 'api_key_placeholder' as const,
          },
        ],
        { placeHolder: 'Choose MCP configuration format to copy' },
      );
      if (!picked) return;
      const snippet = buildMcpConfigSnippet(readConfig().mcpUrl, picked.mode);
      await vscode.env.clipboard.writeText(snippet);
      void vscode.window.showInformationMessage('Copied Lusor MCP configuration JSON to clipboard.');
    }),
  );
}

export function deactivate(): void {}
