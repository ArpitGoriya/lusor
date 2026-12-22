import type {
	IAuthenticate,
	Icon,
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	INodeProperties,
} from 'n8n-workflow';
import { parseBaseUrl } from '../nodes/Lusor/transport';

const ABSOLUTE_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

export class LusorApi implements ICredentialType {
	name = 'lusorApi';

	displayName = 'Lusor API';

	icon: Icon = {
		light: 'file:../nodes/Lusor/lusor.svg',
		dark: 'file:../nodes/Lusor/lusor.dark.svg',
	};

	documentationUrl = 'https://docs.lusor.ai/api-reference/introduction';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			required: true,
			description: 'Workspace API key created in the Lusor dashboard under Settings > API Keys',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.lusor.ai',
			required: true,
			placeholder: 'https://api.lusor.ai',
			description:
				'Base URL of the Lusor API. Must use HTTPS, or loopback HTTP for local development.',
		},
	];

	authenticate: IAuthenticate = async (
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> => {
		const apiKey = typeof credentials.apiKey === 'string' ? credentials.apiKey.trim() : '';
		if (apiKey.length === 0) {
			throw new Error('Lusor API key is required.');
		}

		const parsedBaseUrl = parseBaseUrl(credentials.baseUrl ?? 'https://api.lusor.ai');
		if (!parsedBaseUrl.ok) {
			throw new Error(parsedBaseUrl.error);
		}
		const allowedOrigin = new URL(parsedBaseUrl.url).origin;

		if (requestOptions.baseURL !== undefined) {
			const parsedRequestBaseUrl = parseBaseUrl(requestOptions.baseURL);
			if (!parsedRequestBaseUrl.ok) {
				throw new Error(parsedRequestBaseUrl.error);
			}
			if (new URL(parsedRequestBaseUrl.url).origin !== allowedOrigin) {
				throw new Error('Request base URL origin must match the configured Lusor Base URL.');
			}
			requestOptions.baseURL = parsedRequestBaseUrl.url;
		}

		if (typeof requestOptions.url === 'string') {
			const trimmedUrl = requestOptions.url.trim();
			if (trimmedUrl.startsWith('//') || trimmedUrl.startsWith('\\\\')) {
				throw new Error('Request URL must not be protocol-relative.');
			}
			if (ABSOLUTE_SCHEME_RE.test(trimmedUrl)) {
				const urlWithoutQueryOrHash = trimmedUrl.split(/[?#]/, 1)[0];
				const parsedTargetUrl = parseBaseUrl(urlWithoutQueryOrHash);
				if (!parsedTargetUrl.ok) {
					throw new Error(parsedTargetUrl.error);
				}
				if (new URL(parsedTargetUrl.url).origin !== allowedOrigin) {
					throw new Error('Request URL origin must match the configured Lusor Base URL.');
				}
			} else if (trimmedUrl.length > 0) {
				let resolvedOrigin: string;
				try {
					resolvedOrigin = new URL(trimmedUrl, `${requestOptions.baseURL ?? parsedBaseUrl.url}/`)
						.origin;
				} catch {
					throw new Error('Request URL is not a valid URL.');
				}
				if (resolvedOrigin !== allowedOrigin) {
					throw new Error('Request URL origin must match the configured Lusor Base URL.');
				}
			}
		}

		requestOptions.disableFollowRedirect = true;
		requestOptions.headers = {
			...(requestOptions.headers ?? {}),
			'X-Api-Key': apiKey,
		};

		return requestOptions;
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/me',
			method: 'GET',
		},
	};
}
