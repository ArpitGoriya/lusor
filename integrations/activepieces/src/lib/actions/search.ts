import { lusorAuth } from '../common/auth';
import { LusorClient } from '../common/client';
import { createAction, Property } from '../common/piece-framework';

export const searchAction = createAction({
  auth: lusorAuth,
  name: 'search',
  displayName: 'Search Mobile Videos',
  description: 'Search videos inside TikTok, Instagram, or YouTube on a real phone and extract captions, transcripts, or answers.',
  props: {
    query: Property.ShortText({
      displayName: 'Query',
      description: 'Search query to run inside the mobile app.',
      required: true,
    }),
    app: Property.StaticDropdown({
      displayName: 'App',
      description: 'Target mobile video app.',
      required: true,
      options: {
        options: [
          { label: 'TikTok', value: 'tiktok' },
          { label: 'Instagram', value: 'instagram' },
          { label: 'YouTube', value: 'youtube' },
        ],
      },
    }),
    limit: Property.Number({
      displayName: 'Limit',
      description: 'Maximum number of videos to inspect.',
      required: false,
    }),
    format: Property.Json({
      displayName: 'Format',
      description: 'Optional output format string or object.',
      required: false,
    }),
    maxSecondsPerVideo: Property.Number({
      displayName: 'Max Seconds Per Video',
      description: 'Maximum seconds to watch each video.',
      required: false,
    }),
    captureCaptions: Property.Checkbox({
      displayName: 'Capture Captions',
      description: 'Expand captions while reading each video.',
      required: false,
    }),
    read: Property.StaticDropdown({
      displayName: 'Read Mode',
      description: 'How Lusor reads the screen. Defaults to hybrid.',
      required: false,
      options: {
        options: [
          { label: 'Hybrid (default)', value: 'hybrid' },
          { label: 'Screen (beta)', value: 'screen' },
        ],
      },
    }),
    device: Property.ShortText({
      displayName: 'Device ID',
      description: 'Target phone ID. Optional when the workspace has one phone.',
      required: false,
    }),
    workspaceId: Property.ShortText({
      displayName: 'Workspace ID',
      description: 'Optional workspace ID override.',
      required: false,
    }),
    wait: Property.Checkbox({
      displayName: 'Wait for Completion',
      description: 'Poll until the search reaches a terminal status.',
      required: false,
      defaultValue: true,
    }),
    timeoutSeconds: Property.Number({
      displayName: 'Timeout Seconds',
      description: 'Maximum seconds to wait for completion (default 180, max 900).',
      required: false,
    }),
    baseUrl: Property.ShortText({
      displayName: 'Base URL',
      description: 'Optional Lusor API base URL. Defaults to https://api.lusor.ai.',
      required: false,
    }),
  },
  async run(context) {
    const props = context.propsValue;
    const payload: Record<string, unknown> = {
      query: props.query,
      app: props.app,
    };
    if (props.limit !== undefined) payload.limit = props.limit;
    if (props.format !== undefined) payload.format = props.format;
    if (props.maxSecondsPerVideo !== undefined) {
      payload.maxSecondsPerVideo = props.maxSecondsPerVideo;
    }
    if (props.captureCaptions !== undefined) payload.captureCaptions = props.captureCaptions;
    if (props.read) payload.read = props.read;
    if (props.device) payload.device = props.device;
    if (props.workspaceId) payload.workspaceId = props.workspaceId;

    const client = new LusorClient({
      apiKey: context.auth,
      baseUrl: props.baseUrl,
    });
    return client.search(payload, {
      wait: props.wait ?? true,
      timeoutSeconds: props.timeoutSeconds,
      workspaceId: props.workspaceId,
    });
  },
});
