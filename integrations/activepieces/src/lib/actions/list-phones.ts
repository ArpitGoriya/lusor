import { lusorAuth } from '../common/auth';
import { LusorClient } from '../common/client';
import { createAction, Property } from '../common/piece-framework';

export const listPhonesAction = createAction({
  auth: lusorAuth,
  name: 'list_phones',
  displayName: 'List Phones',
  description: 'List all phones in the workspace, including paired own phones and Lusor Cloud Phones.',
  props: {
    workspaceId: Property.ShortText({
      displayName: 'Workspace ID',
      description: 'Optional workspace ID override.',
      required: false,
    }),
    baseUrl: Property.ShortText({
      displayName: 'Base URL',
      description: 'Optional Lusor API base URL. Defaults to https://api.lusor.ai.',
      required: false,
    }),
  },
  async run(context) {
    const client = new LusorClient({
      apiKey: context.auth,
      baseUrl: context.propsValue.baseUrl,
    });
    return client.listPhones(context.propsValue.workspaceId);
  },
});
