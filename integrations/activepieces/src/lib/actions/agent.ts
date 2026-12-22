import { lusorAuth } from '../common/auth';
import { LusorClient } from '../common/client';
import { createAction, Property } from '../common/piece-framework';

export const agentAction = createAction({
  auth: lusorAuth,
  name: 'agent',
  displayName: 'Run Mobile Agent',
  description: 'Run an autonomous task on a real iPhone or Android phone, check task status, or stop a running session.',
  props: {
    operation: Property.StaticDropdown({
      displayName: 'Operation',
      description: 'Run a new task, check status, or stop a running session.',
      required: false,
      defaultValue: 'run',
      options: {
        options: [
          { label: 'Run Task', value: 'run' },
          { label: 'Get Status', value: 'status' },
          { label: 'Stop Session', value: 'stop' },
        ],
      },
    }),
    taskId: Property.ShortText({
      displayName: 'Task ID',
      description: 'Required for status and stop operations.',
      required: false,
    }),
    prompt: Property.LongText({
      displayName: 'Prompt',
      description: 'Natural-language task instructions for the mobile agent.',
      required: false,
    }),
    schema: Property.Json({
      displayName: 'Output JSON Schema',
      description: 'Optional JSON Schema object describing the structured answer.',
      required: false,
    }),
    maxCredits: Property.Number({
      displayName: 'Max Credits',
      description: 'Optional credit cap for this agent run.',
      required: false,
    }),
    read: Property.StaticDropdown({
      displayName: 'Read Mode',
      description: 'How Lusor reads the screen. Defaults to hybrid.',
      required: false,
      options: {
        options: [
          { label: 'Hybrid (default)', value: 'hybrid' },
          { label: 'Tree', value: 'tree' },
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
      description: 'Poll until the agent run reaches a terminal status.',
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
    const operation = props.operation ?? 'run';
    const client = new LusorClient({
      apiKey: context.auth,
      baseUrl: props.baseUrl,
    });

    if (operation === 'status') {
      if (!props.taskId) {
        throw new Error('taskId is required for agent status.');
      }
      return client.agentStatus(props.taskId, props.workspaceId);
    }

    if (operation === 'stop') {
      if (!props.taskId) {
        throw new Error('taskId is required for stopping a session.');
      }
      return client.stopSession(props.taskId, props.workspaceId);
    }

    if (!props.prompt || props.prompt.trim().length === 0) {
      throw new Error('prompt is required to run an agent task.');
    }

    const payload: Record<string, unknown> = { prompt: props.prompt };
    if (props.schema !== undefined) payload.schema = props.schema;
    if (props.maxCredits !== undefined) payload.maxCredits = props.maxCredits;
    if (props.read) payload.read = props.read;
    if (props.device) payload.device = props.device;
    if (props.workspaceId) payload.workspaceId = props.workspaceId;

    return client.agent(payload, {
      wait: props.wait ?? true,
      timeoutSeconds: props.timeoutSeconds,
      workspaceId: props.workspaceId,
    });
  },
});
