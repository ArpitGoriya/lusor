import { Type, type Static } from "typebox";

const text = () => Type.Optional(Type.String());
const count = () => Type.Optional(Type.Number());
const texts = () => Type.Optional(Type.Array(Type.String()));
const choice = <const T extends string>(values: readonly T[]) => Type.Unsafe<T>({ type: "string", enum: [...values] });

function task(statuses: string) {
  return {
    id: Type.String({ description: "The task id: call the same tool with it as id to keep waiting or to continue." }),
    status: Type.String({ description: `${statuses}, or unknown when the wait ended before the status was read.` }),
    finished: Type.Boolean({ description: "false while the task still runs." }),
    error: text(),
    creditsUsed: count(),
    liveViewUrl: text(),
  };
}

const screenshot = {
  screenshot: Type.Optional(Type.String({ description: "The screenshot's link, or its file path in local mode. Absent when it came inline." })),
  screenshotAttached: Type.Optional(Type.Boolean({ description: "The screenshot was attached to the result as an image." })),
  screenshots: texts(),
};

export const MapOutput = Type.Object({
  url: Type.String(),
  links: Type.Array(Type.Object({ url: Type.String(), title: text() })),
  coverage: Type.Object({ recorded: Type.Number(), base: Type.Number() }),
  message: text(),
});

export const ScrapeOutput = Type.Object({
  ...task("processing, completed, failed or cancelled"),
  url: text(),
  title: text(),
  markdown: text(),
  json: Type.Optional(Type.Unknown({ description: "The fields the schema asked for, as parsed JSON." })),
  ...screenshot,
  screensRead: count(),
  reachedEnd: Type.Optional(Type.Boolean()),
  unverified: Type.Optional(Type.Array(Type.String(), { description: "Schema fields not seen on the screen." })),
});

export const CrawlOutput = Type.Object({
  ...task("scraping, completed, failed or cancelled"),
  completed: count(),
  total: count(),
  pages: Type.Optional(
    Type.Array(
      Type.Object({
        url: Type.String(),
        title: text(),
        depth: Type.Number(),
        screensRead: Type.Number(),
        reachedEnd: Type.Boolean(),
        handle: text(),
        markdown: text(),
        warning: text(),
      }),
      { description: "The crawl's pages from offset on, as many as one call returns." },
    ),
  ),
  offset: count(),
  nextOffset: Type.Optional(Type.Number({ description: "Pass it as offset with id to read the next pages. Absent after the last page." })),
  totalPages: count(),
  stoppedAt: Type.Optional(Type.Object({ url: Type.String(), handle: text() })),
});

export const SearchOutput = Type.Object({
  ...task("processing, completed, failed or cancelled"),
  videos: Type.Optional(
    Type.Array(Type.Object({ handle: text(), caption: text(), likes: text(), comments: text(), scenes: texts(), answer: text() })),
  ),
  warning: text(),
  recordingUrl: text(),
});

export const AgentOutput = Type.Object({
  ...task("processing, awaiting_human, completed, failed or cancelled"),
  output: Type.Optional(Type.Unknown({ description: "The agent's answer: text, or the object the schema asked for." })),
  stopReason: text(),
  recordingUrl: text(),
  question: Type.Optional(
    Type.Object(
      { text: text(), options: texts(), kind: text(), secret: Type.Boolean() },
      { description: "awaiting_human: answer it with action reply, or in the Lusor app when secret." },
    ),
  ),
});

export const InteractOutput = Type.Object({
  ...task("processing, awaiting_human, completed, failed or cancelled"),
  output: Type.Optional(
    Type.Unknown({
      description:
        'The turn\'s output: parsed JSON when it is JSON (one result per direct action, including code "stale_ref" with expectedSeq, currentSeq and a fresh screen on a stale ref failure), text otherwise. Inline pictures are left out.',
    }),
  ),
  markdown: text(),
  json: Type.Optional(Type.Unknown()),
  ...screenshot,
  recordingUrl: text(),
  sessionSeconds: Type.Optional(Type.Number({ description: "stop: how long the task held the phone." })),
});

const Phone = Type.Object({
  id: Type.String(),
  mode: choice(["cloud", "local"]),
  connected: Type.Boolean(),
  state: Type.Optional(Type.String({ description: "Device availability state, such as ready, connected, unauthorized or offline." })),
  nextStep: Type.Optional(Type.String({ description: "Safe recovery step when a device is not ready for commands." })),
  name: text(),
  platform: text(),
  tier: text(),
  model: text(),
  osVersion: text(),
  appVersion: text(),
  udid: text(),
  wdaUrl: text(),
  pairedAt: text(),
});

export const DevicesOutput = Type.Object({
  action: choice(["list", "get", "occupancy"]),
  phones: Type.Optional(Type.Array(Phone, { description: "list: every phone found." })),
  cloudError: Type.Optional(Type.String({ description: "list: why Lusor Cloud phones could not be listed." })),
  localError: Type.Optional(Type.String({ description: "list: why the phones on this computer could not be listed." })),
  phone: Type.Optional(Phone),
  deviceId: text(),
  free: Type.Optional(Type.Boolean({ description: "occupancy: no task is running on the phone." })),
  active: Type.Optional(Type.Object({ taskId: Type.String(), startedAt: text(), source: text(), agentName: text() })),
  queue: Type.Optional(Type.Array(Type.Object({ taskId: Type.String(), agentName: text(), queuedAt: text() }))),
});

export const ACCOUNT_ACTIONS = ["balance", "connect_phone", "catalog", "installs", "install_app", "add_phone", "remove_phone", "wipe_phone"] as const;

export const AccountOutput = Type.Object({
  action: choice(ACCOUNT_ACTIONS),
  workspaceId: text(),
  workspaceName: text(),
  plan: text(),
  creditsRemaining: count(),
  platform: text(),
  link: text(),
  guide: text(),
  needs: texts(),
  steps: texts(),
  apps: Type.Optional(
    Type.Array(Type.Object({ package: Type.String(), name: Type.String(), developer: text(), category: text(), version: text() }), {
      description: "catalog: every matching app.",
    }),
  ),
  deviceId: text(),
  installs: Type.Optional(Type.Array(Type.Object({ package: Type.String(), status: Type.String(), error: text(), updatedAt: Type.String() }))),
  applied: Type.Optional(Type.Boolean({ description: "add_phone, remove_phone, wipe_phone: false for a preview, true once the change is made." })),
  preview: Type.Optional(
    Type.Object(
      {
        previewId: Type.String(),
        expiresAt: Type.String(),
        quantity: count(),
        dueTodayCents: count(),
        creditTodayCents: count(),
        totalAtRenewalCents: count(),
        internetExitCountry: text(),
        internetConnection: text(),
        inboxQuantityChange: count(),
        persistentIpQuantityChange: count(),
        erases: texts(),
      },
      { description: "Confirm with confirm: true and this previewId only after the user agrees. Amounts are in US cents." },
    ),
  ),
  quantity: Type.Optional(Type.Number({ description: "add_phone, remove_phone: the phones on the plan after the change." })),
  billingStatus: text(),
  paymentPending: Type.Optional(Type.Boolean()),
  attempt: count(),
});

export type ScrapeData = Static<typeof ScrapeOutput>;
export type CrawlData = Static<typeof CrawlOutput>;
export type SearchData = Static<typeof SearchOutput>;
export type AgentData = Static<typeof AgentOutput>;
export type InteractData = Static<typeof InteractOutput>;
export type PhoneData = Static<typeof Phone>;
export type DevicesData = Static<typeof DevicesOutput>;
export type AccountData = Static<typeof AccountOutput>;
export type MapData = Static<typeof MapOutput>;
