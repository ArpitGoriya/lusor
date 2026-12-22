import type {
  ValidatedApiBaseUrl,
  ValidatedLiveViewUrl,
  ValidatedMcpUrl,
  ValidatedScreenshotSrc,
  ValidatedWebBaseUrl,
} from './types';

export const DEFAULT_API_BASE_URL = 'https://api.lusor.ai';
export const DEFAULT_MCP_URL = 'https://mcp.lusor.ai/mcp';
export const DEFAULT_WEB_BASE_URL = 'https://app.lusor.ai';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const CONTROL_OR_SPACE_RE = /[\s\x00-\x1f\x7f]/;
const LIVE_VIEW_PATH_RE =
  /^\/live\/(?:[A-Za-z0-9_-]{16,128}|lv1\.[A-Za-z0-9_-]{8,512}\.[A-Za-z0-9_-]{16,128})$/;
const DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export type UrlParseResult<T extends string> =
  | { readonly ok: true; readonly url: T }
  | { readonly ok: false; readonly error: string };

function parseStrictUrl(
  raw: unknown,
  defaultValue: string,
  label: string,
  options?: { readonly rootPathOnly?: boolean },
): UrlParseResult<string> {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, url: defaultValue };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `${label} must be a string.` };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, url: defaultValue };
  }
  if (CONTROL_OR_SPACE_RE.test(trimmed)) {
    return { ok: false, error: `${label} must not contain whitespace or control characters.` };
  }
  if (trimmed.includes('@')) {
    return { ok: false, error: `${label} must not contain credentials or '@' delimiters.` };
  }
  if (trimmed.includes('?') || trimmed.includes('#')) {
    return { ok: false, error: `${label} must not contain '?' query or '#' fragment delimiters.` };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: `${label} is not a valid URL.` };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, error: `${label} must not contain embedded credentials.` };
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    return { ok: false, error: `${label} must not contain query parameters or fragments.` };
  }

  const host = parsed.hostname.toLowerCase();
  const isHttps = parsed.protocol === 'https:';
  const isLoopbackHttp = parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(host);
  if (!isHttps && !isLoopbackHttp) {
    return {
      ok: false,
      error: `${label} must use https://, or http:// strictly on loopback (localhost, 127.0.0.1, ::1).`,
    };
  }

  if (options?.rootPathOnly === true && parsed.pathname !== '/' && parsed.pathname !== '') {
    return { ok: false, error: `${label} must be an origin without a path prefix.` };
  }

  return { ok: true, url: parsed.toString().replace(/\/+$/, '') };
}

export function parseApiBaseUrl(raw: unknown): UrlParseResult<ValidatedApiBaseUrl> {
  const result = parseStrictUrl(raw, DEFAULT_API_BASE_URL, 'API Base URL');
  if (!result.ok) return result;
  return { ok: true, url: result.url as ValidatedApiBaseUrl };
}

export function parseMcpUrl(raw: unknown): UrlParseResult<ValidatedMcpUrl> {
  const result = parseStrictUrl(raw, DEFAULT_MCP_URL, 'MCP URL');
  if (!result.ok) return result;
  return { ok: true, url: result.url as ValidatedMcpUrl };
}

export function parseWebBaseUrl(raw: unknown): UrlParseResult<ValidatedWebBaseUrl> {
  const result = parseStrictUrl(raw, DEFAULT_WEB_BASE_URL, 'Web Base URL', { rootPathOnly: true });
  if (!result.ok) return result;
  return { ok: true, url: result.url as ValidatedWebBaseUrl };
}

export function parseLiveViewUrl(
  raw: unknown,
  configuredWebBaseUrl: unknown = DEFAULT_WEB_BASE_URL,
): UrlParseResult<ValidatedLiveViewUrl> {
  const webBase = parseWebBaseUrl(configuredWebBaseUrl);
  if (!webBase.ok) {
    return { ok: false, error: `Invalid configured web base URL: ${webBase.error}` };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Live View URL must be a string.' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'Live View URL must not be empty.' };
  }
  if (CONTROL_OR_SPACE_RE.test(trimmed)) {
    return { ok: false, error: 'Live View URL must not contain whitespace or control characters.' };
  }
  if (trimmed.includes('@') || trimmed.includes('?') || trimmed.includes('#') || trimmed.includes('\\')) {
    return { ok: false, error: 'Live View URL must not contain credentials, query strings, fragments, or backslashes.' };
  }
  if (trimmed.includes('%') || trimmed.includes('..')) {
    return { ok: false, error: 'Live View URL path must not contain percent escapes or traversal segments.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Live View URL is not a valid URL.' };
  }

  const webParsed = new URL(webBase.url);
  if (parsed.protocol !== webParsed.protocol || parsed.origin !== webParsed.origin) {
    return { ok: false, error: 'Live View URL origin must match the configured Lusor Web Base URL.' };
  }
  if (parsed.username !== '' || parsed.password !== '' || parsed.search !== '' || parsed.hash !== '') {
    return { ok: false, error: 'Live View URL must not contain credentials, query strings, or fragments.' };
  }
  if (!LIVE_VIEW_PATH_RE.test(parsed.pathname)) {
    return { ok: false, error: 'Live View URL path must match /live/<token>.' };
  }
  if (trimmed !== `${parsed.origin}${parsed.pathname}`) {
    return { ok: false, error: 'Live View URL must be in canonical origin + /live/<token> form.' };
  }

  return { ok: true, url: trimmed as ValidatedLiveViewUrl };
}

export function parseScreenshotSrc(raw: unknown): UrlParseResult<ValidatedScreenshotSrc> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Screenshot source must be a string.' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || CONTROL_OR_SPACE_RE.test(trimmed)) {
    return { ok: false, error: 'Screenshot source is empty or contains invalid characters.' };
  }
  if (DATA_IMAGE_RE.test(trimmed)) {
    return { ok: true, url: trimmed as ValidatedScreenshotSrc };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Screenshot source must be an image data URL or HTTPS URL.' };
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, error: 'Screenshot URL must not contain embedded credentials.' };
  }
  const host = parsed.hostname.toLowerCase();
  const isHttps = parsed.protocol === 'https:';
  const isLoopbackHttp = parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(host);
  if (!isHttps && !isLoopbackHttp) {
    return { ok: false, error: 'Screenshot URL must use https:// or loopback http://.' };
  }
  return { ok: true, url: parsed.toString() as ValidatedScreenshotSrc };
}

export function validateApiKey(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new Error('Lusor API key is required.');
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || CONTROL_OR_SPACE_RE.test(trimmed)) {
    throw new Error('Lusor API key must be a non-empty token without spaces or control characters.');
  }
  return trimmed;
}

export function redactSecret(text: string, secret?: string | null): string {
  let output = text;
  if (secret) {
    const trimmed = secret.trim();
    if (trimmed.length > 0) {
      output = output.split(trimmed).join('[REDACTED]');
    }
    if (secret !== trimmed && secret.length > 0) {
      output = output.split(secret).join('[REDACTED]');
    }
  }
  output = output.replace(/(x-api-key\s*[:=]\s*)([^\s"',;]+)/gi, '$1[REDACTED]');
  output = output.replace(/(authorization\s*[:=]\s*bearer\s+)([^\s"',;]+)/gi, '$1[REDACTED]');
  return output;
}
