import type {
  DeviceCategory,
  DeviceStatusKind,
  DirectKeyName,
  ValidatedLiveViewUrl,
  ValidatedScreenshotSrc,
  ValidatedWebBaseUrl,
} from './types';
import { DEFAULT_WEB_BASE_URL, parseLiveViewUrl, parseWebBaseUrl } from './url';

export type LiveViewMode = 'direct' | 'stream';

export interface WebviewInitialState {
  readonly deviceId: string;
  readonly deviceName: string;
  readonly category: DeviceCategory;
  readonly categoryLabel: string;
  readonly platform: string | null;
  readonly status: DeviceStatusKind;
  readonly statusLabel: string;
  readonly mode: LiveViewMode;
  readonly liveViewUrl: ValidatedLiveViewUrl | null;
  readonly screenshotSrc: ValidatedScreenshotSrc | null;
  readonly screenWidth: number | null;
  readonly screenHeight: number | null;
  readonly sessionId: string | null;
}

export type WebviewToHostMessage =
  | { readonly type: 'ready' }
  | { readonly type: 'tap'; readonly x: number; readonly y: number }
  | {
      readonly type: 'swipe';
      readonly startX: number;
      readonly startY: number;
      readonly endX: number;
      readonly endY: number;
      readonly durationMs: number;
    }
  | { readonly type: 'type'; readonly text: string; readonly clear: boolean }
  | { readonly type: 'key'; readonly key: DirectKeyName }
  | { readonly type: 'back' }
  | { readonly type: 'home' }
  | { readonly type: 'recent' }
  | { readonly type: 'refreshScreenshot' }
  | { readonly type: 'startLiveStream' }
  | { readonly type: 'stopSession' }
  | { readonly type: 'openExternalLiveView' };

export type HostToWebviewMessage =
  | {
      readonly type: 'screenshot';
      readonly src: ValidatedScreenshotSrc;
      readonly width: number | null;
      readonly height: number | null;
      readonly sessionId: string | null;
    }
  | {
      readonly type: 'liveView';
      readonly url: ValidatedLiveViewUrl | null;
      readonly sessionId: string | null;
      readonly switchToStream: boolean;
      readonly switchToDirect?: boolean;
    }
  | {
      readonly type: 'status';
      readonly status: DeviceStatusKind;
      readonly statusLabel: string;
      readonly busyText: string | null;
      readonly sessionId: string | null;
    }
  | {
      readonly type: 'error';
      readonly message: string;
    };

function parseDirectKey(raw: unknown): DirectKeyName | null {
  switch (raw) {
    case 'Enter':
    case 'Backspace':
    case 'Tab':
    case 'Escape':
    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight':
    case 'Search':
      return raw;
    default:
      return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readCoord(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100_000) {
    return null;
  }
  return Math.round(value);
}

export function parseWebviewMessage(raw: unknown): WebviewToHostMessage | null {
  if (!isRecord(raw) || typeof raw.type !== 'string') return null;

  switch (raw.type) {
    case 'ready':
    case 'back':
    case 'home':
    case 'recent':
    case 'refreshScreenshot':
    case 'startLiveStream':
    case 'stopSession':
    case 'openExternalLiveView':
      return { type: raw.type };

    case 'tap': {
      const x = readCoord(raw.x);
      const y = readCoord(raw.y);
      if (x === null || y === null) return null;
      return { type: 'tap', x, y };
    }

    case 'swipe': {
      const startX = readCoord(raw.startX);
      const startY = readCoord(raw.startY);
      const endX = readCoord(raw.endX);
      const endY = readCoord(raw.endY);
      if (startX === null || startY === null || endX === null || endY === null) return null;
      const rawDuration =
        typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs)
          ? Math.round(raw.durationMs)
          : 300;
      const durationMs = Math.min(Math.max(rawDuration, 50), 10_000);
      return { type: 'swipe', startX, startY, endX, endY, durationMs };
    }

    case 'type': {
      if (typeof raw.text !== 'string' || raw.text.length === 0 || raw.text.length > 8_192) {
        return null;
      }
      const clear = raw.clear === true;
      return { type: 'type', text: raw.text, clear };
    }

    case 'key': {
      const key = parseDirectKey(raw.key);
      if (!key) return null;
      return { type: 'key', key };
    }

    default:
      return null;
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildWebviewCsp(options: {
  readonly nonce: string;
  readonly webBaseUrl: ValidatedWebBaseUrl;
  readonly allowLoopbackImages?: boolean;
}): string {
  const webOrigin = new URL(options.webBaseUrl).origin;
  const imgSources = options.allowLoopbackImages
    ? 'data: https: http://127.0.0.1:* http://localhost:*'
    : 'data: https:';
  return [
    "default-src 'none'",
    `script-src 'nonce-${options.nonce}'`,
    `img-src ${imgSources}`,
    `frame-src ${webOrigin}`,
    "style-src 'unsafe-inline'",
  ].join('; ');
}

export function renderLiveViewHtml(options: {
  readonly nonce: string;
  readonly webBaseUrl?: string;
  readonly allowLoopbackImages?: boolean;
  readonly initialState: WebviewInitialState;
}): string {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(options.nonce)) {
    throw new Error('Webview nonce must be a 16-128 character alphanumeric/base64url token.');
  }

  const parsedWebBase = parseWebBaseUrl(options.webBaseUrl ?? DEFAULT_WEB_BASE_URL);
  if (!parsedWebBase.ok) {
    throw new Error(parsedWebBase.error);
  }
  const webBaseUrl = parsedWebBase.url;
  const webOrigin = new URL(webBaseUrl).origin;

  let safeLiveViewUrl: ValidatedLiveViewUrl | null = null;
  if (options.initialState.liveViewUrl) {
    const validated = parseLiveViewUrl(options.initialState.liveViewUrl, webBaseUrl);
    if (validated.ok) {
      safeLiveViewUrl = validated.url;
    }
  }

  const safeInitialState: WebviewInitialState = {
    ...options.initialState,
    liveViewUrl: safeLiveViewUrl,
    mode: options.initialState.mode === 'stream' && safeLiveViewUrl ? 'stream' : 'direct',
  };

  const csp = buildWebviewCsp({
    nonce: options.nonce,
    webBaseUrl,
    allowLoopbackImages: options.allowLoopbackImages ?? webOrigin.startsWith('http://'),
  });

  const title = escapeHtml(`${safeInitialState.deviceName} · Lusor Live View`);
  const deviceName = escapeHtml(safeInitialState.deviceName);
  const categoryLabel = escapeHtml(safeInitialState.categoryLabel);
  const statusLabel = escapeHtml(safeInitialState.statusLabel);
  const isIos =
    safeInitialState.category === 'cloud_iphone' ||
    (safeInitialState.platform?.toLowerCase() ?? '') === 'ios';

  const initialIframeSrc = safeLiveViewUrl ? ` src="${escapeHtml(safeLiveViewUrl)}"` : '';
  const initialImgSrc = safeInitialState.screenshotSrc
    ? ` src="${escapeHtml(safeInitialState.screenshotSrc)}"`
    : '';
  const initialJson = serializeInlineJson({
    ...safeInitialState,
    webOrigin,
    isIos,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      color-scheme: light dark;
      --lusor-bezel: #121214;
      --lusor-bezel-border: rgba(255, 255, 255, 0.12);
      --lusor-screen-bg: #0b0b0c;
      --lusor-accent: #0ea5e9;
      --lusor-good: #2ea882;
      --lusor-warn: #d97706;
      --lusor-err: #ef4444;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: var(--vscode-editor-background, #1e1e1e);
      color: var(--vscode-foreground, #cccccc);
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
      font-size: var(--vscode-font-size, 13px);
    }

    .app {
      display: flex;
      flex-direction: column;
      height: 100vh;
      width: 100%;
      gap: 10px;
      padding: 10px 14px 12px;
    }

    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.25));
      flex-shrink: 0;
    }

    .identity {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .device-name {
      font-weight: 600;
      font-size: 13px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 220px;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 500;
      border: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.3));
      background: var(--vscode-badge-background, rgba(128, 128, 128, 0.14));
      color: var(--vscode-foreground, #cccccc);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--lusor-good);
      flex-shrink: 0;
    }

    .status-pill[data-status="busy"] .status-dot { background: var(--lusor-accent); }
    .status-pill[data-status="paused"] .status-dot,
    .status-pill[data-status="booting"] .status-dot { background: var(--lusor-warn); }
    .status-pill[data-status="offline"] .status-dot { background: #737373; }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .segmented {
      display: inline-flex;
      padding: 2px;
      border-radius: 8px;
      background: var(--vscode-input-background, rgba(128, 128, 128, 0.14));
      border: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.25));
    }

    .segmented button {
      border: none;
      background: transparent;
      color: var(--vscode-descriptionForeground, #999);
      padding: 3px 9px;
      border-radius: 6px;
      font-size: 11.5px;
      font-weight: 500;
    }

    .segmented button[aria-pressed="true"] {
      background: var(--vscode-button-background, #0ea5e9);
      color: var(--vscode-button-foreground, #ffffff);
    }

    button {
      font: inherit;
      color: var(--vscode-button-secondaryForeground, var(--vscode-foreground, #cccccc));
      background: var(--vscode-button-secondaryBackground, rgba(128, 128, 128, 0.18));
      border: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.28));
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 12px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      user-select: none;
    }

    button:hover:not(:disabled) {
      background: var(--vscode-button-secondaryHoverBackground, rgba(128, 128, 128, 0.28));
    }

    button.primary {
      background: var(--vscode-button-background, #0ea5e9);
      color: var(--vscode-button-foreground, #ffffff);
      border-color: transparent;
    }

    button.primary:hover:not(:disabled) {
      background: var(--vscode-button-hoverBackground, #0284c7);
    }

    button.danger {
      border-color: rgba(239, 68, 68, 0.45);
      color: var(--vscode-errorForeground, #f87171);
    }

    button:disabled {
      opacity: 0.48;
    }

    button:focus-visible, input:focus-visible {
      outline: 2px solid var(--vscode-focusBorder, #0ea5e9);
      outline-offset: 1px;
    }

    .banner {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 7px;
      font-size: 12px;
      flex-shrink: 0;
      border: 1px solid rgba(239, 68, 68, 0.35);
      background: rgba(239, 68, 68, 0.12);
      color: var(--vscode-errorForeground, #fca5a5);
    }

    .banner.visible {
      display: flex;
    }

    .stage-wrap {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
      padding: 2px 0;
    }

    .bezel {
      position: relative;
      height: 100%;
      max-height: 100%;
      max-width: 100%;
      aspect-ratio: 9 / 19.5;
      background: var(--lusor-bezel);
      border: 1px solid var(--lusor-bezel-border);
      border-radius: 28px;
      padding: 8px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.32);
      display: flex;
      flex-direction: column;
    }

    .screen {
      position: relative;
      flex: 1 1 auto;
      width: 100%;
      height: 100%;
      border-radius: 20px;
      overflow: hidden;
      background: var(--lusor-screen-bg);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .layer {
      position: absolute;
      inset: 0;
      display: none;
      align-items: center;
      justify-content: center;
    }

    .layer.active {
      display: flex;
    }

    #stage-direct {
      touch-action: none;
      user-select: none;
    }

    #stage-direct[aria-busy="true"] {
      cursor: progress;
    }

    #screen-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: none;
      user-select: none;
      -webkit-user-drag: none;
      pointer-events: none;
    }

    #screen-img.loaded {
      display: block;
    }

    #empty-stage {
      text-align: center;
      padding: 20px;
      color: #a3a3a3;
      font-size: 12px;
      line-height: 1.5;
      max-width: 240px;
    }

    #live-iframe {
      width: 100%;
      height: 100%;
      border: 0;
      background: #0b0b0c;
    }

    .stream-fallback {
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 20px;
      text-align: center;
      color: #a3a3a3;
      font-size: 12px;
      line-height: 1.45;
    }

    .stream-fallback.visible {
      display: flex;
    }

    .busy-chip {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(11, 11, 12, 0.84);
      color: #f5f5f5;
      border: 1px solid rgba(255, 255, 255, 0.14);
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      pointer-events: none;
      opacity: 0;
      transition: opacity 120ms ease;
      z-index: 4;
      white-space: nowrap;
    }

    .busy-chip.visible {
      opacity: 1;
    }

    .tap-marker {
      position: absolute;
      width: 22px;
      height: 22px;
      margin-left: -11px;
      margin-top: -11px;
      border-radius: 50%;
      border: 2px solid var(--lusor-accent);
      background: rgba(14, 165, 233, 0.22);
      pointer-events: none;
      opacity: 0;
      z-index: 5;
      transition: opacity 220ms ease, transform 220ms ease;
    }

    .tap-marker.show {
      opacity: 1;
      transform: scale(1.15);
    }

    .dock {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.25));
    }

    .controls-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .input-row {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
    }

    .text-input {
      flex: 1 1 auto;
      min-width: 120px;
      padding: 5px 8px;
      border-radius: 6px;
      border: 1px solid var(--vscode-input-border, rgba(128, 128, 128, 0.35));
      background: var(--vscode-input-background, rgba(128, 128, 128, 0.12));
      color: var(--vscode-input-foreground, var(--vscode-foreground, #cccccc));
      font: inherit;
      font-size: 12px;
    }

    .clear-label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      color: var(--vscode-descriptionForeground, #999);
      white-space: nowrap;
    }

    .hint-line {
      text-align: center;
      font-size: 11px;
      color: var(--vscode-descriptionForeground, #999);
      font-variant-numeric: tabular-nums;
    }

    @media (prefers-reduced-motion: reduce) {
      .busy-chip, .tap-marker {
        transition: none;
      }
    }
  </style>
</head>
<body>
  <div class="app">
    <header class="header">
      <div class="identity">
        <span class="device-name" id="device-name">${deviceName}</span>
        <span class="pill" id="category-pill">${categoryLabel}</span>
        <span class="pill status-pill" id="status-pill" data-status="${escapeHtml(safeInitialState.status)}">
          <span class="status-dot" aria-hidden="true"></span>
          <span id="status-text">${statusLabel}</span>
        </span>
      </div>
      <div class="header-actions">
        <div class="segmented" role="group" aria-label="View mode">
          <button type="button" id="btn-mode-direct" aria-pressed="${safeInitialState.mode === 'direct' ? 'true' : 'false'}">Direct Control</button>
          <button type="button" id="btn-mode-stream" aria-pressed="${safeInitialState.mode === 'stream' ? 'true' : 'false'}">Live Stream</button>
        </div>
        <button type="button" id="btn-refresh" title="Capture a fresh screenshot">Refresh</button>
        <button type="button" id="btn-stop" class="danger" title="Stop active interact session"${safeInitialState.sessionId ? '' : ' disabled'}>Stop</button>
      </div>
    </header>

    <div class="banner" id="error-banner" role="alert">
      <span id="error-text"></span>
      <button type="button" id="btn-dismiss-error" aria-label="Dismiss error">Dismiss</button>
    </div>

    <main class="stage-wrap">
      <div class="bezel" id="phone-bezel">
        <div class="screen" id="phone-screen">
          <div class="busy-chip" id="busy-chip" aria-live="polite"></div>
          <div class="tap-marker" id="tap-marker" aria-hidden="true"></div>

          <div class="layer${safeInitialState.mode === 'direct' ? ' active' : ''}" id="stage-direct" role="application" aria-label="Interactive phone screen. Click to tap, drag to swipe.">
            <img id="screen-img"${initialImgSrc} alt="Current phone screen" draggable="false" />
            <div id="empty-stage">
              <p>Click <strong>Refresh</strong> to capture the current screen, then click to tap or drag to swipe.</p>
            </div>
          </div>

          <div class="layer${safeInitialState.mode === 'stream' ? ' active' : ''}" id="stage-stream">
            <iframe
              id="live-iframe"${initialIframeSrc}
              title="Lusor Live View Stream"
              sandbox="allow-scripts allow-same-origin"
              allow="autoplay"
              referrerpolicy="no-referrer"
            ></iframe>
            <div class="stream-fallback${safeLiveViewUrl ? '' : ' visible'}" id="stream-fallback">
              <span>Live Stream watches an active run on this phone. Switch to Direct Control for interactive screenshots, taps, swipes, and text.</span>
              <div class="controls-row">
                <button type="button" class="primary" id="btn-start-stream">Connect to Active Run</button>
                <button type="button" id="btn-switch-direct">Use Direct Control</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <footer class="dock">
      <div class="input-row">
        <input
          type="text"
          id="type-input"
          class="text-input"
          placeholder="Type text, login, or 2FA code directly to the phone..."
          autocomplete="off"
          spellcheck="false"
          aria-label="Text to send to phone"
        />
        <button type="button" id="btn-mask" aria-pressed="false" title="Mask input for passwords or 2FA codes">Mask</button>
        <label class="clear-label" title="Clear focused field before typing">
          <input type="checkbox" id="chk-clear" />
          Clear
        </label>
        <button type="button" id="btn-send-text" class="primary">Send</button>
      </div>

      <div class="controls-row">
        <button type="button" id="btn-back" title="Navigate back">Back</button>
        <button type="button" id="btn-home" title="Go to Home screen">Home</button>
        <button type="button" id="btn-recent" title="Open recent apps">Recent</button>
        <button type="button" id="btn-key-enter" title="Press Enter key">Enter</button>
        <button type="button" id="btn-key-backspace" title="Press Backspace key">Backspace</button>
        <button type="button" id="btn-key-search" title="Press Search key">Search</button>
        <button type="button" id="btn-open-external" title="Open Live View link in browser"${safeLiveViewUrl ? '' : ' disabled'}>Open Stream</button>
      </div>

      <div class="hint-line" id="hint-line">Click screen to tap · Drag to swipe · Credentials sent here stay out of agent chat</div>
    </footer>
  </div>

  <script nonce="${escapeHtml(options.nonce)}">
    (function () {
      const vscode = typeof acquireVsCodeApi === 'function'
        ? acquireVsCodeApi()
        : { postMessage: function (msg) { window.__lusorPostedMessages = window.__lusorPostedMessages || []; window.__lusorPostedMessages.push(msg); } };

      const state = ${initialJson};
      let mode = state.mode === 'stream' && state.liveViewUrl ? 'stream' : 'direct';
      let screenWidth = typeof state.screenWidth === 'number' && state.screenWidth > 0 ? state.screenWidth : null;
      let screenHeight = typeof state.screenHeight === 'number' && state.screenHeight > 0 ? state.screenHeight : null;
      let liveViewUrl = state.liveViewUrl || null;
      let sessionId = state.sessionId || null;
      let pointerStart = null;
      let markerTimer = null;

      const stageDirect = document.getElementById('stage-direct');
      const stageStream = document.getElementById('stage-stream');
      const screenImg = document.getElementById('screen-img');
      const emptyStage = document.getElementById('empty-stage');
      const liveIframe = document.getElementById('live-iframe');
      const streamFallback = document.getElementById('stream-fallback');
      const busyChip = document.getElementById('busy-chip');
      const tapMarker = document.getElementById('tap-marker');
      const statusPill = document.getElementById('status-pill');
      const statusText = document.getElementById('status-text');
      const errorBanner = document.getElementById('error-banner');
      const errorText = document.getElementById('error-text');
      const btnModeDirect = document.getElementById('btn-mode-direct');
      const btnModeStream = document.getElementById('btn-mode-stream');
      const btnRefresh = document.getElementById('btn-refresh');
      const btnStop = document.getElementById('btn-stop');
      const btnStartStream = document.getElementById('btn-start-stream');
      const btnSwitchDirect = document.getElementById('btn-switch-direct');
      const btnOpenExternal = document.getElementById('btn-open-external');
      const btnDismissError = document.getElementById('btn-dismiss-error');
      const typeInput = document.getElementById('type-input');
      const chkClear = document.getElementById('chk-clear');
      const btnMask = document.getElementById('btn-mask');
      const btnSendText = document.getElementById('btn-send-text');
      const btnBack = document.getElementById('btn-back');
      const btnHome = document.getElementById('btn-home');
      const btnRecent = document.getElementById('btn-recent');
      const btnKeyEnter = document.getElementById('btn-key-enter');
      const btnKeyBackspace = document.getElementById('btn-key-backspace');
      const btnKeySearch = document.getElementById('btn-key-search');
      const hintLine = document.getElementById('hint-line');

      function showError(message) {
        errorText.textContent = String(message || 'Unexpected error');
        errorBanner.classList.add('visible');
      }

      function clearError() {
        errorBanner.classList.remove('visible');
        errorText.textContent = '';
      }

      function setBusy(text) {
        if (text) {
          busyChip.textContent = text;
          busyChip.classList.add('visible');
        } else {
          busyChip.classList.remove('visible');
        }
      }

      function syncButtons() {
        const isBusy = state.status === 'busy';
        btnModeDirect.setAttribute('aria-pressed', mode === 'direct' ? 'true' : 'false');
        btnModeStream.setAttribute('aria-pressed', mode === 'stream' ? 'true' : 'false');
        stageDirect.classList.toggle('active', mode === 'direct');
        stageStream.classList.toggle('active', mode === 'stream');
        stageDirect.setAttribute('aria-busy', isBusy ? 'true' : 'false');
        if (isBusy) {
          pointerStart = null;
        }
        btnStop.disabled = !sessionId && !isBusy;
        btnRefresh.disabled = isBusy;
        btnStartStream.disabled = isBusy;
        btnModeStream.disabled = isBusy && !liveViewUrl;
        btnSendText.disabled = isBusy;
        typeInput.disabled = isBusy;
        chkClear.disabled = isBusy;
        btnBack.disabled = isBusy;
        btnHome.disabled = isBusy;
        btnRecent.disabled = isBusy;
        btnKeyEnter.disabled = isBusy;
        btnKeyBackspace.disabled = isBusy;
        btnKeySearch.disabled = isBusy;
        btnOpenExternal.disabled = !liveViewUrl;
        if (liveViewUrl) {
          streamFallback.classList.remove('visible');
          liveIframe.style.display = 'block';
        } else {
          liveIframe.style.display = 'none';
          streamFallback.classList.add('visible');
        }
        hintLine.textContent = mode === 'stream'
          ? 'Watch-only ticketed Live View stream · Switch to Direct Control to tap or swipe'
          : 'Click screen to tap · Drag to swipe · Credentials sent here stay out of agent chat';
      }

      function setMode(nextMode) {
        if (nextMode === 'stream' && !liveViewUrl && state.status === 'busy') {
          return;
        }
        mode = nextMode === 'stream' ? 'stream' : 'direct';
        if (mode === 'stream' && !liveViewUrl) {
          vscode.postMessage({ type: 'startLiveStream' });
        }
        syncButtons();
      }

      function getImageBox() {
        const rect = stageDirect.getBoundingClientRect();
        const w = screenWidth || screenImg.naturalWidth || 1080;
        const h = screenHeight || screenImg.naturalHeight || 2340;
        if (rect.width <= 0 || rect.height <= 0) return null;
        const stageRatio = rect.width / rect.height;
        const imgRatio = w / h;
        let renderW = rect.width;
        let renderH = rect.height;
        let offsetX = 0;
        let offsetY = 0;
        if (imgRatio > stageRatio) {
          renderH = rect.width / imgRatio;
          offsetY = (rect.height - renderH) / 2;
        } else {
          renderW = rect.height * imgRatio;
          offsetX = (rect.width - renderW) / 2;
        }
        return {
          left: rect.left + offsetX,
          top: rect.top + offsetY,
          width: renderW,
          height: renderH,
          deviceWidth: w,
          deviceHeight: h,
        };
      }

      function mapPoint(clientX, clientY, box) {
        const rx = Math.min(Math.max((clientX - box.left) / box.width, 0), 1);
        const ry = Math.min(Math.max((clientY - box.top) / box.height, 0), 1);
        return {
          x: Math.min(Math.max(Math.round(rx * box.deviceWidth), 0), Math.max(0, Math.round(box.deviceWidth) - 1)),
          y: Math.min(Math.max(Math.round(ry * box.deviceHeight), 0), Math.max(0, Math.round(box.deviceHeight) - 1)),
        };
      }

      function showTapRipple(clientX, clientY) {
        const rect = stageDirect.getBoundingClientRect();
        tapMarker.style.left = (clientX - rect.left) + 'px';
        tapMarker.style.top = (clientY - rect.top) + 'px';
        tapMarker.classList.add('show');
        if (markerTimer) clearTimeout(markerTimer);
        markerTimer = setTimeout(function () {
          tapMarker.classList.remove('show');
        }, 260);
      }

      screenImg.addEventListener('load', function () {
        if (!screenWidth && screenImg.naturalWidth > 0) screenWidth = screenImg.naturalWidth;
        if (!screenHeight && screenImg.naturalHeight > 0) screenHeight = screenImg.naturalHeight;
        screenImg.classList.add('loaded');
        emptyStage.style.display = 'none';
      });

      if (state.screenshotSrc) {
        screenImg.classList.add('loaded');
        emptyStage.style.display = 'none';
      }

      stageDirect.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0 || mode !== 'direct' || state.status === 'busy') return;
        pointerStart = {
          clientX: ev.clientX,
          clientY: ev.clientY,
          time: Date.now(),
        };
        if (typeof stageDirect.setPointerCapture === 'function') {
          try { stageDirect.setPointerCapture(ev.pointerId); } catch (_) {}
        }
      });

      stageDirect.addEventListener('pointerup', function (ev) {
        if (!pointerStart || mode !== 'direct' || state.status === 'busy') {
          pointerStart = null;
          return;
        }
        const start = pointerStart;
        pointerStart = null;
        const box = getImageBox();
        if (!box) return;
        const p1 = mapPoint(start.clientX, start.clientY, box);
        const p2 = mapPoint(ev.clientX, ev.clientY, box);
        const dist = Math.hypot(ev.clientX - start.clientX, ev.clientY - start.clientY);
        showTapRipple(ev.clientX, ev.clientY);
        clearError();
        if (dist < 10) {
          vscode.postMessage({ type: 'tap', x: p1.x, y: p1.y });
        } else {
          const durationMs = Math.min(Math.max(Date.now() - start.time, 120), 1500);
          vscode.postMessage({
            type: 'swipe',
            startX: p1.x,
            startY: p1.y,
            endX: p2.x,
            endY: p2.y,
            durationMs: durationMs,
          });
        }
      });

      stageDirect.addEventListener('pointercancel', function () {
        pointerStart = null;
      });

      function sendTypedText() {
        if (state.status === 'busy') return;
        const text = typeInput.value;
        if (!text) return;
        clearError();
        vscode.postMessage({ type: 'type', text: text, clear: Boolean(chkClear.checked) });
        typeInput.value = '';
      }

      btnSendText.addEventListener('click', sendTypedText);
      typeInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          sendTypedText();
        }
      });

      btnMask.addEventListener('click', function () {
        const masked = typeInput.type === 'password';
        typeInput.type = masked ? 'text' : 'password';
        btnMask.setAttribute('aria-pressed', masked ? 'false' : 'true');
        btnMask.textContent = masked ? 'Mask' : 'Masked';
      });

      btnModeDirect.addEventListener('click', function () { setMode('direct'); });
      btnModeStream.addEventListener('click', function () { setMode('stream'); });
      btnSwitchDirect.addEventListener('click', function () { setMode('direct'); });
      btnStartStream.addEventListener('click', function () {
        if (state.status === 'busy') return;
        clearError();
        vscode.postMessage({ type: 'startLiveStream' });
      });
      btnRefresh.addEventListener('click', function () {
        if (state.status === 'busy') return;
        clearError();
        vscode.postMessage({ type: mode === 'stream' ? 'startLiveStream' : 'refreshScreenshot' });
      });
      liveIframe.addEventListener('error', function () {
        liveViewUrl = null;
        liveIframe.removeAttribute('src');
        showError('Live View stream ended or expired. Click Refresh to check for an active run or switch to Direct Control.');
        syncButtons();
      });
      btnStop.addEventListener('click', function () {
        clearError();
        vscode.postMessage({ type: 'stopSession' });
      });
      btnOpenExternal.addEventListener('click', function () {
        if (liveViewUrl) vscode.postMessage({ type: 'openExternalLiveView' });
      });
      btnDismissError.addEventListener('click', clearError);

      btnBack.addEventListener('click', function () { if (state.status === 'busy') return; clearError(); vscode.postMessage({ type: 'back' }); });
      btnHome.addEventListener('click', function () { if (state.status === 'busy') return; clearError(); vscode.postMessage({ type: 'home' }); });
      btnRecent.addEventListener('click', function () { if (state.status === 'busy') return; clearError(); vscode.postMessage({ type: 'recent' }); });
      btnKeyEnter.addEventListener('click', function () { if (state.status === 'busy') return; clearError(); vscode.postMessage({ type: 'key', key: 'Enter' }); });
      btnKeyBackspace.addEventListener('click', function () { if (state.status === 'busy') return; clearError(); vscode.postMessage({ type: 'key', key: 'Backspace' }); });
      btnKeySearch.addEventListener('click', function () { if (state.status === 'busy') return; clearError(); vscode.postMessage({ type: 'key', key: 'Search' }); });

      function isNestedFrameSource(source) {
        if (!source) return false;
        if (liveIframe && liveIframe.contentWindow && source === liveIframe.contentWindow) {
          return true;
        }
        if (window.frames) {
          for (let i = 0; i < window.frames.length; i += 1) {
            if (window.frames[i] === source) return true;
          }
        }
        return false;
      }

      // INVARIANT: accept only same-origin host messages (including the outer webview shell) and reject nested iframes.
      function isTrustedHostMessage(event) {
        if (!event || isNestedFrameSource(event.source)) return false;
        if (typeof window.origin !== 'string' || window.origin === '' || window.origin === 'null') {
          return false;
        }
        return event.origin === window.origin;
      }

      window.addEventListener('message', function (event) {
        if (!isTrustedHostMessage(event)) return;
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        switch (msg.type) {
          case 'screenshot': {
            if (typeof msg.width === 'number' && msg.width > 0) screenWidth = msg.width;
            if (typeof msg.height === 'number' && msg.height > 0) screenHeight = msg.height;
            if (typeof msg.sessionId === 'string') sessionId = msg.sessionId;
            if (typeof msg.src === 'string' && msg.src.length > 0) {
              screenImg.src = msg.src;
              screenImg.classList.add('loaded');
              emptyStage.style.display = 'none';
            }
            setBusy(null);
            syncButtons();
            break;
          }
          case 'liveView': {
            const livePathRe = /^\\/live\\/(?:[A-Za-z0-9_-]{16,128}|lv1\\.[A-Za-z0-9_-]{8,512}\\.[A-Za-z0-9_-]{16,128})$/;
            let acceptedUrl = null;
            if (typeof msg.url === 'string' && msg.url.startsWith(state.webOrigin + '/live/')) {
              const suffix = msg.url.slice(state.webOrigin.length);
              if (!msg.url.includes('?') && !msg.url.includes('#') && !msg.url.includes('@') && livePathRe.test(suffix)) {
                acceptedUrl = msg.url;
              }
            }
            liveViewUrl = acceptedUrl;
            if ('sessionId' in msg) {
              sessionId = typeof msg.sessionId === 'string' && msg.sessionId.length > 0 ? msg.sessionId : null;
            }
            if (liveViewUrl) {
              if (liveIframe.getAttribute('src') !== liveViewUrl) {
                liveIframe.setAttribute('src', liveViewUrl);
              }
              if (msg.switchToStream) mode = 'stream';
            } else {
              liveIframe.removeAttribute('src');
              if (msg.switchToDirect) mode = 'direct';
            }
            syncButtons();
            break;
          }
          case 'status': {
            if (typeof msg.status === 'string') {
              state.status = msg.status;
              statusPill.setAttribute('data-status', msg.status);
            }
            if (typeof msg.statusLabel === 'string') {
              statusText.textContent = msg.statusLabel;
            }
            if ('sessionId' in msg) {
              sessionId = msg.sessionId || null;
            }
            setBusy(msg.busyText || null);
            syncButtons();
            break;
          }
          case 'error': {
            if (state.status !== 'busy') {
              setBusy(null);
            }
            showError(msg.message || 'Action failed.');
            syncButtons();
            break;
          }
        }
      });

      syncButtons();
      vscode.postMessage({ type: 'ready' });
    })();
  </script>
</body>
</html>`;
}
