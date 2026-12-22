import { DEFAULT_BASE_URL, LusorClient, redactSecret } from '../nodes/Lusor/client';

export interface INodeParams {
  label: string;
  name: string;
  type: string;
  default?: unknown;
  description?: string;
  optional?: boolean;
  additionalParams?: boolean;
  placeholder?: string;
  credentialNames?: string[];
  options?: Array<{ label: string; name: string; description?: string }>;
}

export interface INodeCredential {
  label: string;
  name: string;
  version: number;
  description?: string;
  inputs: INodeParams[];
}

export class LusorApi implements INodeCredential {
  label: string;
  name: string;
  version: number;
  description: string;
  inputs: INodeParams[];

  constructor() {
    this.label = 'Lusor API';
    this.name = 'lusorApi';
    this.version = 1.0;
    this.description =
      'Authenticate requests to the Lusor REST API using a workspace API key (X-Api-Key header).';
    this.inputs = [
      {
        label: 'API Key',
        name: 'apiKey',
        type: 'password',
        description: 'Workspace API key from Settings > API Keys in the Lusor dashboard.',
      },
      {
        label: 'Base URL',
        name: 'baseUrl',
        type: 'string',
        default: DEFAULT_BASE_URL,
        optional: true,
        description:
          'Defaults to https://api.lusor.ai. Must use https://, or http:// strictly on loopback.',
      },
    ];
  }

  async testCredential(
    credentialData: { apiKey?: unknown; baseUrl?: unknown },
    fetchFn?: typeof fetch,
  ): Promise<{ valid: true } | { valid: false; error: string }> {
    const apiKey = typeof credentialData.apiKey === 'string' ? credentialData.apiKey : '';
    try {
      const client = new LusorClient({
        apiKey,
        baseUrl: typeof credentialData.baseUrl === 'string' ? credentialData.baseUrl : undefined,
        fetchFn,
      });
      await client.verifyCredentials();
      return { valid: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { valid: false, error: redactSecret(message, apiKey) };
    }
  }
}

export const credClass = LusorApi;
