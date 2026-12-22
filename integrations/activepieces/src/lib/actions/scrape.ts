import { lusorAuth } from '../common/auth';
import { LusorClient } from '../common/client';
import { createAction, Property } from '../common/piece-framework';

export const scrapeAction = createAction({
  auth: lusorAuth,
  name: 'scrape',
  displayName: 'Scrape Screen',
  description: 'Open an app:// screen or web URL on a real phone and extract Markdown, JSON, screenshots, or video data.',
  props: {
    url: Property.ShortText({
      displayName: 'URL or App Address',
      description: 'Target app:// screen address (for example app://settings/general/about) or HTTPS URL.',
      required: true,
    }),
    app: Property.ShortText({
      displayName: 'App',
      description: 'Optional app name, package ID, or bundle ID.',
      required: false,
    }),
    formats: Property.Json({
      displayName: 'Formats',
      description: 'Optional array of output formats such as ["markdown"], ["screenshot"], or [{"type": "json", "schema": {...}}].',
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
    freshLaunch: Property.Checkbox({
      displayName: 'Fresh Launch',
      description: 'Restart the app before opening the address.',
      required: false,
    }),
    maxScreens: Property.Number({
      displayName: 'Max Screens',
      description: 'Maximum number of scrolled screens to read.',
      required: false,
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
      description: 'Poll until the scrape reaches a terminal status.',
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
    const payload: Record<string, unknown> = { url: props.url };
    if (props.app) payload.app = props.app;
    if (props.formats !== undefined) payload.formats = props.formats;
    if (props.read) payload.read = props.read;
    if (props.freshLaunch !== undefined) payload.freshLaunch = props.freshLaunch;
    if (props.maxScreens !== undefined) payload.maxScreens = props.maxScreens;
    if (props.device) payload.device = props.device;
    if (props.workspaceId) payload.workspaceId = props.workspaceId;

    const client = new LusorClient({
      apiKey: context.auth,
      baseUrl: props.baseUrl,
    });
    return client.scrape(payload, {
      wait: props.wait ?? true,
      timeoutSeconds: props.timeoutSeconds,
      workspaceId: props.workspaceId,
    });
  },
});
