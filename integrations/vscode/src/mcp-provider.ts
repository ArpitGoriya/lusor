import type { AuthStore } from './auth';
import { DEFAULT_MCP_URL, parseMcpUrl } from './url';

export const MCP_PROVIDER_ID = 'lusor.mcp';
export const MCP_SERVER_LABEL = 'Lusor Mobile MCP';

export interface DisposableLike {
  dispose(): void;
}

export interface UriLike {
  toString(skipEncoding?: boolean): string;
}

export interface McpHttpServerDefinitionLike {
  readonly label: string;
  readonly uri: UriLike;
  headers?: Record<string, string>;
  version?: string;
}

export type McpHttpServerDefinitionConstructor = new (
  label: string,
  uri: UriLike,
  headers?: Record<string, string>,
  version?: string,
) => McpHttpServerDefinitionLike;

export interface McpServerDefinitionProviderLike {
  readonly onDidChangeMcpServerDefinitions?: (listener: () => unknown) => DisposableLike;
  provideMcpServerDefinitions(token?: unknown): McpHttpServerDefinitionLike[] | Promise<McpHttpServerDefinitionLike[]>;
  resolveMcpServerDefinition(
    server: McpHttpServerDefinitionLike,
    token?: unknown,
  ): McpHttpServerDefinitionLike | Promise<McpHttpServerDefinitionLike>;
}

export interface EventEmitterLike {
  readonly event: (listener: () => unknown) => DisposableLike;
  fire(): void;
  dispose(): void;
}

export interface VscodeMcpRuntime {
  readonly lm?: {
    registerMcpServerDefinitionProvider?: (
      id: string,
      provider: McpServerDefinitionProviderLike,
    ) => DisposableLike;
  };
  readonly McpHttpServerDefinition?: McpHttpServerDefinitionConstructor;
  readonly Uri: {
    parse(value: string): UriLike;
  };
  readonly EventEmitter: new () => EventEmitterLike;
}

export interface McpProviderConfig {
  getMcpUrl(): string;
  isAutoRegisterEnabled(): boolean;
  readonly version: string;
  readonly onDidInvalidMcpUrl?: (error: string) => void;
}

export interface McpProviderRegistration {
  readonly registered: boolean;
  readonly provider: McpServerDefinitionProviderLike;
  notifyChanged(): void;
  dispose(): void;
}

function stripAuthorizationHeader(
  headers: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!headers) return undefined;
  const next: Record<string, string> = {};
  let removed = false;
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === 'authorization') {
      removed = true;
      continue;
    }
    next[key] = value;
  }
  if (!removed) return headers;
  return Object.keys(next).length > 0 ? next : undefined;
}

function createDefinition(
  runtime: VscodeMcpRuntime,
  label: string,
  uri: UriLike,
  headers: Record<string, string> | undefined,
  version: string | undefined,
): McpHttpServerDefinitionLike {
  if (typeof runtime.McpHttpServerDefinition === 'function') {
    if (headers === undefined) {
      return new runtime.McpHttpServerDefinition(label, uri, undefined, version);
    }
    return new runtime.McpHttpServerDefinition(label, uri, headers, version);
  }
  const definition: McpHttpServerDefinitionLike = {
    label,
    uri,
    ...(headers !== undefined ? { headers } : {}),
    ...(version !== undefined ? { version } : {}),
  };
  return definition;
}

export function createLusorMcpProvider(options: {
  readonly runtime: VscodeMcpRuntime;
  readonly auth: AuthStore;
  readonly config: McpProviderConfig;
}): {
  readonly provider: McpServerDefinitionProviderLike;
  notifyChanged(): void;
  dispose(): void;
} {
  const emitter = new options.runtime.EventEmitter();

  const provider: McpServerDefinitionProviderLike = {
    onDidChangeMcpServerDefinitions: emitter.event,

    provideMcpServerDefinitions(): McpHttpServerDefinitionLike[] {
      if (!options.config.isAutoRegisterEnabled()) {
        return [];
      }
      const parsed = parseMcpUrl(options.config.getMcpUrl());
      if (!parsed.ok) {
        options.config.onDidInvalidMcpUrl?.(parsed.error);
        return [];
      }
      const uri = options.runtime.Uri.parse(parsed.url);
      // INVARIANT: omit headers here so editors trigger native OAuth 2.1 + PKCE when no API key is saved.
      return [createDefinition(options.runtime, MCP_SERVER_LABEL, uri, undefined, options.config.version)];
    },

    async resolveMcpServerDefinition(
      server: McpHttpServerDefinitionLike,
    ): Promise<McpHttpServerDefinitionLike> {
      const parsedApproved = parseMcpUrl(options.config.getMcpUrl());
      const approvedUriString = parsedApproved.ok
        ? options.runtime.Uri.parse(parsedApproved.url).toString()
        : null;
      const serverUriString =
        typeof server.uri?.toString === 'function' ? server.uri.toString() : '';

      // INVARIANT: bind SecretStorage Bearer attachment strictly to the approved user-configured MCP endpoint.
      if (
        !parsedApproved.ok ||
        (serverUriString !== parsedApproved.url && serverUriString !== approvedUriString)
      ) {
        const cleanedHeaders = stripAuthorizationHeader(server.headers);
        if (cleanedHeaders === server.headers) {
          return server;
        }
        return createDefinition(
          options.runtime,
          server.label,
          server.uri,
          cleanedHeaders,
          server.version,
        );
      }

      const apiKey = await options.auth.getApiKey();
      if (!apiKey) {
        return server;
      }
      const mergedHeaders: Record<string, string> = {
        ...(stripAuthorizationHeader(server.headers) ?? {}),
        Authorization: `Bearer ${apiKey}`,
      };
      return createDefinition(options.runtime, server.label, server.uri, mergedHeaders, server.version);
    },
  };

  const authSub = options.auth.onDidChange(() => {
    emitter.fire();
  });

  return {
    provider,
    notifyChanged(): void {
      emitter.fire();
    },
    dispose(): void {
      authSub.dispose();
      emitter.dispose();
    },
  };
}

export function registerLusorMcpProvider(options: {
  readonly runtime: VscodeMcpRuntime;
  readonly auth: AuthStore;
  readonly config: McpProviderConfig;
}): McpProviderRegistration {
  const created = createLusorMcpProvider(options);
  const registerFn = options.runtime.lm?.registerMcpServerDefinitionProvider;
  if (typeof registerFn !== 'function') {
    return {
      registered: false,
      provider: created.provider,
      notifyChanged: created.notifyChanged,
      dispose: created.dispose,
    };
  }

  const registration = registerFn.call(options.runtime.lm, MCP_PROVIDER_ID, created.provider);
  return {
    registered: true,
    provider: created.provider,
    notifyChanged: created.notifyChanged,
    dispose(): void {
      registration.dispose();
      created.dispose();
    },
  };
}

export type McpConfigMode = 'oauth' | 'api_key_placeholder';

export function buildMcpConfigSnippet(rawMcpUrl: unknown, mode: McpConfigMode): string {
  const parsed = parseMcpUrl(rawMcpUrl);
  const url = parsed.ok ? parsed.url : DEFAULT_MCP_URL;
  const serverEntry =
    mode === 'oauth'
      ? {
          type: 'http',
          url,
        }
      : {
          type: 'http',
          url,
          headers: {
            Authorization: 'Bearer <YOUR_LUSOR_API_KEY>',
          },
        };

  return JSON.stringify(
    {
      mcpServers: {
        lusor: serverEntry,
      },
    },
    null,
    2,
  );
}
