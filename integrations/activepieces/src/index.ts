import { agentAction } from './lib/actions/agent';
import { crawlAction } from './lib/actions/crawl';
import { interactAction } from './lib/actions/interact';
import { listPhonesAction } from './lib/actions/list-phones';
import { mapAction } from './lib/actions/map';
import { scrapeAction } from './lib/actions/scrape';
import { searchAction } from './lib/actions/search';
import { lusorAuth } from './lib/common/auth';
import { createPiece, PieceCategory } from './lib/common/piece-framework';

export const lusor = createPiece({
  name: 'lusor',
  displayName: 'Lusor',
  description: 'Control real iPhone and Android apps and extract mobile app data inside Activepieces flows.',
  auth: lusorAuth,
  minimumSupportedRelease: '0.36.1',
  logoUrl: 'https://lusor.ai/favicon.svg',
  categories: [PieceCategory.ARTIFICIAL_INTELLIGENCE, PieceCategory.DEVELOPER_TOOLS],
  authors: ['lusor-ai'],
  actions: [
    listPhonesAction,
    scrapeAction,
    searchAction,
    crawlAction,
    mapAction,
    interactAction,
    agentAction,
  ],
  triggers: [],
});

export {
  agentAction,
  crawlAction,
  interactAction,
  listPhonesAction,
  lusorAuth,
  mapAction,
  scrapeAction,
  searchAction,
};
export * from './lib/common/client';
