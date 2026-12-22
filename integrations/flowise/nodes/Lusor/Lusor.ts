import type { INodeParams } from '../../credentials/LusorApi.credential';
import {
  DEFAULT_TIMEOUT_SECONDS,
  isPlainObject,
  LusorClient,
} from './client';

export type ICommonObject = Record<string, unknown>;

export interface INodeData {
  inputs?: ICommonObject;
  credential?: string;
}

export interface INode {
  label: string;
  name: string;
  version: number;
  type: string;
  icon: string;
  category: string;
  description: string;
  baseClasses: string[];
  credential?: INodeParams;
  inputs: INodeParams[];
  init(nodeData: INodeData, input: string, options?: ICommonObject): Promise<unknown>;
}

export interface LusorStructuredTool {
  readonly name: LusorToolName;
  readonly description: string;
  readonly schema: Record<string, unknown>;
  call(input: string | Record<string, unknown>): Promise<string>;
}

export type LusorToolName =
  | 'scrape'
  | 'search'
  | 'crawl'
  | 'map'
  | 'interact'
  | 'agent'
  | 'list_phones';

const ALL_TOOL_NAMES: readonly LusorToolName[] = [
  'scrape',
  'search',
  'crawl',
  'map',
  'interact',
  'agent',
  'list_phones',
];

function parseToolInput(input: string | Record<string, unknown>): Record<string, unknown> {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.length === 0) {
      return {};
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      throw new Error('Tool input string must be valid JSON.');
    }
    if (!isPlainObject(parsed)) {
      throw new Error('Tool input JSON must decode to an object.');
    }
    return parsed;
  }
  if (!isPlainObject(input)) {
    throw new Error('Tool input must be a JSON object or JSON string.');
  }
  return input;
}

function optionalString(obj: Record<string, unknown>, key: string): string | undefined {
  const value = obj[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function optionalNumber(obj: Record<string, unknown>, key: string): number | undefined {
  const value = obj[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function optionalBoolean(obj: Record<string, unknown>, key: string): boolean | undefined {
  const value = obj[key];
  return typeof value === 'boolean' ? value : undefined;
}

function resolveEnabledTools(raw: unknown): readonly LusorToolName[] {
  if (Array.isArray(raw)) {
    const selected = raw.filter(
      (entry): entry is LusorToolName =>
        typeof entry === 'string' && ALL_TOOL_NAMES.includes(entry as LusorToolName),
    );
    return selected.length > 0 ? selected : ALL_TOOL_NAMES;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return resolveEnabledTools(parsed);
      }
    } catch {
      const parts = raw
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      return resolveEnabledTools(parts);
    }
  }
  return ALL_TOOL_NAMES;
}

export function createLusorTools(
  client: LusorClient,
  defaults?: {
    device?: string;
    workspaceId?: string;
    timeoutSeconds?: number;
  },
): Record<LusorToolName, LusorStructuredTool> {
  const defaultDevice = defaults?.device;
  const defaultWorkspaceId = defaults?.workspaceId;
  const defaultTimeout = defaults?.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS;

  const listPhonesTool: LusorStructuredTool = {
    name: 'list_phones',
    description: 'List all phones in the Lusor workspace, including paired own phones and Lusor Cloud Phones.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Optional workspace ID override.' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const result = await client.listPhones(workspaceId);
      return JSON.stringify(result);
    },
  };

  const scrapeTool: LusorStructuredTool = {
    name: 'scrape',
    description:
      'Open an app:// screen or HTTPS URL on a real phone and extract Markdown, JSON, screenshots, or video data.',
    schema: {
      type: 'object',
      required: ['url'],
      properties: {
        url: { type: 'string', description: 'Target app:// screen address or HTTPS URL.' },
        app: { type: 'string', description: 'Optional app name, package ID, or bundle ID.' },
        formats: { type: 'array', description: 'Optional output formats array.' },
        read: { type: 'string', enum: ['hybrid', 'screen'] },
        freshLaunch: { type: 'boolean' },
        maxScreens: { type: 'integer' },
        device: { type: 'string' },
        workspaceId: { type: 'string' },
        wait: { type: 'boolean' },
        timeoutSeconds: { type: 'number' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const url = optionalString(args, 'url');
      if (!url) {
        throw new Error('scrape requires a non-empty url.');
      }
      const device = optionalString(args, 'device') ?? defaultDevice;
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const payload: Record<string, unknown> = { url };
      const app = optionalString(args, 'app');
      if (app) payload.app = app;
      if (args.formats !== undefined) payload.formats = args.formats;
      const read = optionalString(args, 'read');
      if (read) payload.read = read;
      const freshLaunch = optionalBoolean(args, 'freshLaunch');
      if (freshLaunch !== undefined) payload.freshLaunch = freshLaunch;
      const maxScreens = optionalNumber(args, 'maxScreens');
      if (maxScreens !== undefined) payload.maxScreens = maxScreens;
      if (device) payload.device = device;
      if (workspaceId) payload.workspaceId = workspaceId;

      const result = await client.scrape(payload, {
        wait: optionalBoolean(args, 'wait') ?? true,
        timeoutSeconds: optionalNumber(args, 'timeoutSeconds') ?? defaultTimeout,
        workspaceId,
      });
      return JSON.stringify(result);
    },
  };

  const searchTool: LusorStructuredTool = {
    name: 'search',
    description:
      'Search TikTok, Instagram, or YouTube inside the real mobile app and extract captions, transcripts, and metadata.',
    schema: {
      type: 'object',
      required: ['query', 'app'],
      properties: {
        query: { type: 'string' },
        app: { type: 'string', enum: ['tiktok', 'instagram', 'youtube'] },
        limit: { type: 'integer' },
        format: { description: 'Optional output format string or object.' },
        maxSecondsPerVideo: { type: 'integer' },
        captureCaptions: { type: 'boolean' },
        read: { type: 'string', enum: ['hybrid', 'screen'] },
        device: { type: 'string' },
        workspaceId: { type: 'string' },
        wait: { type: 'boolean' },
        timeoutSeconds: { type: 'number' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const query = optionalString(args, 'query');
      const app = optionalString(args, 'app');
      if (!query || !app) {
        throw new Error('search requires non-empty query and app.');
      }
      const device = optionalString(args, 'device') ?? defaultDevice;
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const payload: Record<string, unknown> = { query, app };
      const limit = optionalNumber(args, 'limit');
      if (limit !== undefined) payload.limit = limit;
      if (args.format !== undefined) payload.format = args.format;
      const maxSecondsPerVideo = optionalNumber(args, 'maxSecondsPerVideo');
      if (maxSecondsPerVideo !== undefined) payload.maxSecondsPerVideo = maxSecondsPerVideo;
      const captureCaptions = optionalBoolean(args, 'captureCaptions');
      if (captureCaptions !== undefined) payload.captureCaptions = captureCaptions;
      const read = optionalString(args, 'read');
      if (read) payload.read = read;
      if (device) payload.device = device;
      if (workspaceId) payload.workspaceId = workspaceId;

      const result = await client.search(payload, {
        wait: optionalBoolean(args, 'wait') ?? true,
        timeoutSeconds: optionalNumber(args, 'timeoutSeconds') ?? defaultTimeout,
        workspaceId,
      });
      return JSON.stringify(result);
    },
  };

  const crawlTool: LusorStructuredTool = {
    name: 'crawl',
    description: 'Walk multiple screens inside a mobile app from a starting app:// address.',
    schema: {
      type: 'object',
      required: ['url'],
      properties: {
        url: { type: 'string' },
        limit: { type: 'integer' },
        maxDiscoveryDepth: { type: 'integer' },
        includePaths: { type: 'array', items: { type: 'string' } },
        excludePaths: { type: 'array', items: { type: 'string' } },
        haltOnInterruption: { type: 'boolean' },
        freshLaunch: { type: 'boolean' },
        continueFrom: { type: 'string' },
        resume: { type: 'string', enum: ['continue', 'startOver', 'goto'] },
        scrapeOptions: { type: 'object' },
        read: { type: 'string', enum: ['hybrid', 'screen'] },
        device: { type: 'string' },
        workspaceId: { type: 'string' },
        wait: { type: 'boolean' },
        timeoutSeconds: { type: 'number' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const url = optionalString(args, 'url');
      if (!url) {
        throw new Error('crawl requires a non-empty url.');
      }
      const device = optionalString(args, 'device') ?? defaultDevice;
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const payload: Record<string, unknown> = { url };
      const limit = optionalNumber(args, 'limit');
      if (limit !== undefined) payload.limit = limit;
      const maxDiscoveryDepth = optionalNumber(args, 'maxDiscoveryDepth');
      if (maxDiscoveryDepth !== undefined) payload.maxDiscoveryDepth = maxDiscoveryDepth;
      if (Array.isArray(args.includePaths)) payload.includePaths = args.includePaths;
      if (Array.isArray(args.excludePaths)) payload.excludePaths = args.excludePaths;
      const haltOnInterruption = optionalBoolean(args, 'haltOnInterruption');
      if (haltOnInterruption !== undefined) payload.haltOnInterruption = haltOnInterruption;
      const freshLaunch = optionalBoolean(args, 'freshLaunch');
      if (freshLaunch !== undefined) payload.freshLaunch = freshLaunch;
      const continueFrom = optionalString(args, 'continueFrom');
      if (continueFrom) payload.continueFrom = continueFrom;
      const resume = optionalString(args, 'resume');
      if (resume) payload.resume = resume;
      if (isPlainObject(args.scrapeOptions)) payload.scrapeOptions = args.scrapeOptions;
      const read = optionalString(args, 'read');
      if (read) payload.read = read;
      if (device) payload.device = device;
      if (workspaceId) payload.workspaceId = workspaceId;

      const result = await client.crawl(payload, {
        wait: optionalBoolean(args, 'wait') ?? true,
        timeoutSeconds: optionalNumber(args, 'timeoutSeconds') ?? defaultTimeout,
        workspaceId,
      });
      return JSON.stringify(result);
    },
  };

  const mapTool: LusorStructuredTool = {
    name: 'map',
    description:
      'List known app:// screen addresses from the Lusor app index synchronously without touching a phone.',
    schema: {
      type: 'object',
      required: ['url'],
      properties: {
        url: { type: 'string' },
        search: { type: 'string' },
        limit: { type: 'integer' },
        device: { type: 'string' },
        workspaceId: { type: 'string' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const url = optionalString(args, 'url');
      if (!url) {
        throw new Error('map requires a non-empty url.');
      }
      const device = optionalString(args, 'device') ?? defaultDevice;
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const payload: Record<string, unknown> = { url };
      const search = optionalString(args, 'search');
      if (search) payload.search = search;
      const limit = optionalNumber(args, 'limit');
      if (limit !== undefined) payload.limit = limit;
      if (device) payload.device = device;
      if (workspaceId) payload.workspaceId = workspaceId;

      const result = await client.map(payload);
      return JSON.stringify(result);
    },
  };

  const interactTool: LusorStructuredTool = {
    name: 'interact',
    description:
      'Start, continue, check, or stop multi-turn phone interactions using prompt, code, or 0-based direct actions.',
    schema: {
      type: 'object',
      properties: {
        operation: { type: 'string', enum: ['start', 'continue', 'status', 'stop'] },
        taskId: { type: 'string' },
        url: { type: 'string' },
        app: { type: 'string' },
        prompt: { type: 'string' },
        code: { type: 'string' },
        direct: {
          description:
            'Single action or array using 0-based refs ({ref, seq}), 0-based selectors ({text|desc|res, index}), or coordinates ({x, y}).',
        },
        read: { type: 'string', enum: ['hybrid', 'tree', 'screen'] },
        formats: { type: 'array' },
        freshLaunch: { type: 'boolean' },
        haltOnInterruption: { type: 'boolean' },
        device: { type: 'string' },
        workspaceId: { type: 'string' },
        wait: { type: 'boolean' },
        timeoutSeconds: { type: 'number' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const operation = optionalString(args, 'operation') ?? 'start';
      const taskId = optionalString(args, 'taskId');
      const device = optionalString(args, 'device') ?? defaultDevice;
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const wait = optionalBoolean(args, 'wait') ?? true;
      const timeoutSeconds = optionalNumber(args, 'timeoutSeconds') ?? defaultTimeout;

      if (operation === 'status') {
        if (!taskId) throw new Error('taskId is required for interact status.');
        return JSON.stringify(await client.interactStatus(taskId, workspaceId));
      }
      if (operation === 'stop') {
        if (!taskId) throw new Error('taskId is required for interact stop.');
        return JSON.stringify(await client.interactStop(taskId));
      }

      const payload: Record<string, unknown> = {};
      const prompt = optionalString(args, 'prompt');
      if (prompt) payload.prompt = prompt;
      const code = optionalString(args, 'code');
      if (code) payload.code = code;
      if (args.direct !== undefined) payload.direct = args.direct;
      const read = optionalString(args, 'read');
      if (read) payload.read = read;
      if (args.formats !== undefined) payload.formats = args.formats;
      const haltOnInterruption = optionalBoolean(args, 'haltOnInterruption');
      if (haltOnInterruption !== undefined) payload.haltOnInterruption = haltOnInterruption;
      if (workspaceId) payload.workspaceId = workspaceId;

      if (operation === 'continue') {
        if (!taskId) throw new Error('taskId is required for interact continue.');
        const result = await client.interactContinue(taskId, payload, {
          wait,
          timeoutSeconds,
          workspaceId,
        });
        return JSON.stringify(result);
      }

      if (operation !== 'start') {
        throw new Error(`Unsupported interact operation "${operation}".`);
      }

      const url = optionalString(args, 'url');
      if (url) payload.url = url;
      const app = optionalString(args, 'app');
      if (app) payload.app = app;
      const freshLaunch = optionalBoolean(args, 'freshLaunch');
      if (freshLaunch !== undefined) payload.freshLaunch = freshLaunch;
      if (device) payload.device = device;

      const result = await client.interactStart(payload, {
        wait,
        timeoutSeconds,
        workspaceId,
      });
      return JSON.stringify(result);
    },
  };

  const agentTool: LusorStructuredTool = {
    name: 'agent',
    description:
      'Run an autonomous mobile agent task on a real iPhone or Android phone, check task status, or stop a session.',
    schema: {
      type: 'object',
      properties: {
        operation: { type: 'string', enum: ['run', 'status', 'stop'] },
        taskId: { type: 'string' },
        prompt: { type: 'string' },
        schema: { type: 'object' },
        maxCredits: { type: 'integer' },
        read: { type: 'string', enum: ['hybrid', 'tree', 'screen'] },
        device: { type: 'string' },
        workspaceId: { type: 'string' },
        wait: { type: 'boolean' },
        timeoutSeconds: { type: 'number' },
      },
    },
    async call(rawInput) {
      const args = parseToolInput(rawInput);
      const operation = optionalString(args, 'operation') ?? 'run';
      const taskId = optionalString(args, 'taskId');
      const device = optionalString(args, 'device') ?? defaultDevice;
      const workspaceId = optionalString(args, 'workspaceId') ?? defaultWorkspaceId;
      const wait = optionalBoolean(args, 'wait') ?? true;
      const timeoutSeconds = optionalNumber(args, 'timeoutSeconds') ?? defaultTimeout;

      if (operation === 'status') {
        if (!taskId) throw new Error('taskId is required for agent status.');
        return JSON.stringify(await client.agentStatus(taskId, workspaceId));
      }
      if (operation === 'stop') {
        if (!taskId) throw new Error('taskId is required for stopping a session.');
        return JSON.stringify(await client.stopSession(taskId, workspaceId));
      }
      if (operation !== 'run') {
        throw new Error(`Unsupported agent operation "${operation}".`);
      }

      const prompt = optionalString(args, 'prompt');
      if (!prompt) {
        throw new Error('prompt is required to run an agent task.');
      }

      const payload: Record<string, unknown> = { prompt };
      if (isPlainObject(args.schema)) payload.schema = args.schema;
      const maxCredits = optionalNumber(args, 'maxCredits');
      if (maxCredits !== undefined) payload.maxCredits = maxCredits;
      const read = optionalString(args, 'read');
      if (read) payload.read = read;
      if (device) payload.device = device;
      if (workspaceId) payload.workspaceId = workspaceId;

      const result = await client.agent(payload, {
        wait,
        timeoutSeconds,
        workspaceId,
      });
      return JSON.stringify(result);
    },
  };

  return {
    scrape: scrapeTool,
    search: searchTool,
    crawl: crawlTool,
    map: mapTool,
    interact: interactTool,
    agent: agentTool,
    list_phones: listPhonesTool,
  };
}

export class LusorTools implements INode {
  label: string;
  name: string;
  version: number;
  type: string;
  icon: string;
  category: string;
  description: string;
  baseClasses: string[];
  credential: INodeParams;
  inputs: INodeParams[];

  constructor() {
    this.label = 'Lusor Phone Tools';
    this.name = 'lusorTools';
    this.version = 1.0;
    this.type = 'LusorTools';
    this.icon = 'lusor.svg';
    this.category = 'Tools';
    this.description =
      'Structured Lusor tools for real iPhone and Android mobile app automation and data extraction.';
    this.baseClasses = [this.type, 'Tool'];
    this.credential = {
      label: 'Connect Credential',
      name: 'credential',
      type: 'credential',
      credentialNames: ['lusorApi'],
    };
    this.inputs = [
      {
        label: 'Enabled Tools',
        name: 'enabledTools',
        type: 'multiOptions',
        optional: true,
        default: [...ALL_TOOL_NAMES],
        options: [
          { label: 'Scrape Screen', name: 'scrape' },
          { label: 'Search Mobile Videos', name: 'search' },
          { label: 'Crawl Mobile App', name: 'crawl' },
          { label: 'Map App Screens', name: 'map' },
          { label: 'Interact With Phone', name: 'interact' },
          { label: 'Run Mobile Agent', name: 'agent' },
          { label: 'List Phones', name: 'list_phones' },
        ],
      },
      {
        label: 'Default Device ID',
        name: 'device',
        type: 'string',
        optional: true,
        additionalParams: true,
        description: 'Optional default phone ID when the workspace has more than one phone.',
      },
      {
        label: 'Default Workspace ID',
        name: 'workspaceId',
        type: 'string',
        optional: true,
        additionalParams: true,
      },
      {
        label: 'Timeout Seconds',
        name: 'timeoutSeconds',
        type: 'number',
        default: DEFAULT_TIMEOUT_SECONDS,
        optional: true,
        additionalParams: true,
      },
    ];
  }

  async init(
    nodeData: INodeData,
    _input: string,
    options?: ICommonObject,
  ): Promise<LusorStructuredTool[]> {
    const inputs = nodeData.inputs ?? {};
    const credentialData = isPlainObject(options?.credentialData)
      ? options.credentialData
      : isPlainObject(inputs.credentialData)
        ? inputs.credentialData
        : {};

    const apiKey = typeof credentialData.apiKey === 'string' ? credentialData.apiKey : '';
    const baseUrl =
      typeof credentialData.baseUrl === 'string' ? credentialData.baseUrl : undefined;
    const fetchFn =
      typeof options?.fetchFn === 'function' ? (options.fetchFn as typeof fetch) : undefined;
    const sleepFn =
      typeof options?.sleepFn === 'function'
        ? (options.sleepFn as (ms: number) => Promise<void>)
        : undefined;

    const client = new LusorClient({
      apiKey,
      baseUrl,
      fetchFn,
      sleepFn,
    });

    const toolMap = createLusorTools(client, {
      device: optionalString(inputs, 'device'),
      workspaceId: optionalString(inputs, 'workspaceId'),
      timeoutSeconds: optionalNumber(inputs, 'timeoutSeconds'),
    });

    const enabled = resolveEnabledTools(inputs.enabledTools);
    return enabled.map((name) => toolMap[name]);
  }
}

export const nodeClass = LusorTools;
