import * as vscode from 'vscode';
import type { LusorApiClient } from './api';
import {
  buildDevicePresentation,
  deviceCategoryLabel,
  deviceStatusLabel,
  sortDevicesForSidebar,
  type DeviceStatusKind,
  type LusorDevice,
} from './types';

function statusThemeIcon(status: DeviceStatusKind): vscode.ThemeIcon {
  switch (status) {
    case 'ready':
      return new vscode.ThemeIcon('device-mobile', new vscode.ThemeColor('testing.iconPassed'));
    case 'busy':
      return new vscode.ThemeIcon('sync~spin', new vscode.ThemeColor('charts.blue'));
    case 'booting':
      return new vscode.ThemeIcon('loading~spin', new vscode.ThemeColor('charts.yellow'));
    case 'paused':
      return new vscode.ThemeIcon('debug-pause', new vscode.ThemeColor('charts.yellow'));
    case 'offline':
      return new vscode.ThemeIcon('circle-slash', new vscode.ThemeColor('disabledForeground'));
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export class DeviceTreeItem extends vscode.TreeItem {
  readonly device: LusorDevice;

  constructor(device: LusorDevice) {
    const presentation = buildDevicePresentation(device);
    super(presentation.label, vscode.TreeItemCollapsibleState.None);

    this.device = device;
    this.id = device.id;
    this.description = presentation.description;
    this.contextValue = presentation.contextValue;
    this.iconPath = statusThemeIcon(presentation.status);

    const tooltipLines: string[] = [
      `**${presentation.label}**`,
      `Type: ${deviceCategoryLabel(device)}`,
      `Status: ${deviceStatusLabel(presentation.status)}`,
      `Device ID: \`${device.id}\``,
    ];
    if (device.platform) {
      tooltipLines.push(`Platform: ${device.platform}`);
    }
    if (device.androidVersion) {
      tooltipLines.push(`Android: ${device.androidVersion}`);
    }
    if (device.occupancy?.active) {
      const active = device.occupancy.active;
      tooltipLines.push(
        `Active session: \`${active.sessionId}\`${active.agentName ? ` (${active.agentName})` : ''}`,
      );
    }
    if (device.timedDeleteAt && presentation.status === 'paused') {
      tooltipLines.push(`Auto-delete if left paused: ${device.timedDeleteAt}`);
    }
    this.tooltip = new vscode.MarkdownString(tooltipLines.join('  \n'));

    if (device.connected) {
      this.command = {
        command: 'lusor.openLiveView',
        title: 'Open Live View',
        arguments: [this],
      };
    }
  }
}

export class DevicesTreeDataProvider implements vscode.TreeDataProvider<DeviceTreeItem> {
  private readonly emitter = new vscode.EventEmitter<DeviceTreeItem | undefined | void>();
  readonly onDidChangeTreeData: vscode.Event<DeviceTreeItem | undefined | void> =
    this.emitter.event;

  private devices: LusorDevice[] = [];
  private lastError: string | null = null;

  constructor(
    private readonly getClient: () => Promise<LusorApiClient | null>,
    private readonly getWorkspaceId: () => string | undefined,
    private readonly onStateUpdate?: (state: { readonly hasApiKey: boolean; readonly deviceCount: number }) => void,
  ) {}

  getCachedDevices(): readonly LusorDevice[] {
    return this.devices;
  }

  getLastError(): string | null {
    return this.lastError;
  }

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(element: DeviceTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: DeviceTreeItem): Promise<DeviceTreeItem[]> {
    if (element) return [];

    const client = await this.getClient();
    if (!client) {
      this.devices = [];
      this.lastError = null;
      this.onStateUpdate?.({ hasApiKey: false, deviceCount: 0 });
      return [];
    }

    try {
      const list = await client.listDevices(this.getWorkspaceId());
      this.devices = sortDevicesForSidebar(list);
      this.lastError = null;
      this.onStateUpdate?.({ hasApiKey: true, deviceCount: this.devices.length });
      return this.devices.map((device) => new DeviceTreeItem(device));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not load Lusor devices.';
      this.lastError = message;
      this.devices = [];
      this.onStateUpdate?.({ hasApiKey: true, deviceCount: 0 });
      void vscode.window.showErrorMessage(message);
      return [];
    }
  }

  dispose(): void {
    this.emitter.dispose();
  }
}
