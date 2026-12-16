import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { LusorError, type Lusor, type LusorClient } from "@lusor/sdk";
import { Type, type Static } from "typebox";
import { lusorClient } from "./client.ts";
import { LIMITS, failure, renderCallLine, renderResultView, result, type ToolResult } from "./format.ts";
import { cloudOnly } from "./local.ts";
import { cloudOnlyMode, oneOf } from "./params.ts";
import { ACCOUNT_ACTIONS as ACTIONS, AccountOutput, type AccountData } from "./schemas.ts";

const APP_URL = "https://app.lusor.ai/?utm_source=pi&utm_medium=package&utm_campaign=pi-phone-use";

type Action = (typeof ACTIONS)[number];

const CONNECT_STEPS = {
  android: {
    link: "https://lusor.ai/android",
    guide: "https://docs.lusor.ai/help/connect-your-android",
    needs: ["An Android phone on Android 12 or later", "A computer signed in to the Lusor app to approve the phone's code", "A free phone slot on the plan"],
    steps: [
      `On the computer, open the Lusor app (${APP_URL}), go to Phones, choose Add phone, then Personal Android, and keep that window open.`,
      "On the phone, open lusor.ai/android in the browser, install the download (allow installing from this source) and open the Lusor app.",
      "Tap Sign in on the phone. It shows an eight-character code: type it on the computer under Add phone and choose Confirm.",
      "On the phone, pick the workspace and tap Add phone.",
      "Follow the phone's prompts: turn on Lusor agent in Accessibility, let Lusor run in the background and allow it over other apps. It then shows Ready for agents.",
    ],
  },
  iphone: {
    link: "https://docs.lusor.ai/help/install-the-mac-app",
    guide: "https://docs.lusor.ai/help/connect-your-iphone",
    needs: [
      "A Mac with Apple silicon and the full Xcode from the Mac App Store, signed in with an Apple ID (a free one works)",
      "An iPhone on iOS 16 or later and a USB cable that carries data",
      "A free phone slot on the plan",
    ],
    steps: [
      "Install and open the Lusor Mac app, sign in, pick the workspace and choose Pair my iPhone.",
      "Plug in the unlocked iPhone and tap Trust on it.",
      "Turn on Developer Mode on the iPhone (Settings, Privacy & Security, Developer Mode), restart and confirm.",
      "Back on the Mac, choose the signing method and Build and Install, and keep the iPhone unlocked until it shows online.",
    ],
  },
} as const;

const WIPE_ERASES = [
  "every installed app and its data",
  "every account signed in on the phone",
  "files, photos and downloads",
  "settings, and any GPS location set on it",
];

const WIPE_PREVIEW_MS = 10 * 60 * 1000;

type WipePreview = { workspaceId: string; deviceId: string; expiresAt: number };

const wipePreviews = new Map<string, WipePreview>();

const parameters = Type.Object({
    action: oneOf(ACTIONS, "balance, connect_phone, catalog, installs, install_app, add_phone, remove_phone or wipe_phone."),
    platform: Type.Optional(oneOf(["iphone", "android"], "connect_phone: the user's phone. Ask if you do not know.")),
    device_id: Type.Optional(Type.String({ description: "installs, install_app, remove_phone, wipe_phone: the phone's id from lusor_devices." })),
    app_id: Type.Optional(Type.String({ minLength: 1, description: 'install_app: the catalog app, by package (com.instagram.android) or name ("Instagram").' })),
    search: Type.Optional(Type.String({ description: "catalog: keep only apps whose name, package, developer or category contains these words." })),
    quantity: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, description: "add_phone preview: how many Lusor Phones (default 1)." })),
    country: Type.Optional(
      Type.String({ pattern: "^[A-Za-z]{2}$", description: "add_phone preview: where the phone's Internet exits, a two-letter country code such as us or US (default us)." }),
    ),
    connection: Type.Optional(
      oneOf(["persistent", "rotating"], "add_phone preview: persistent (default) gives the phone a static IP where its country has one; rotating does not."),
    ),
    preview_id: Type.Optional(
      Type.String({ minLength: 1, description: "add_phone, remove_phone, wipe_phone with confirm: the preview_id of the preview the user agreed to." }),
    ),
    confirm: Type.Optional(
      Type.Boolean({ description: "add_phone, remove_phone, wipe_phone: true only after the user agreed to the preview. Without it nothing changes." }),
    ),
    mode: cloudOnlyMode,
});

type Params = Static<typeof parameters>;

export function registerAccount(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "lusor_account",
    label: "Lusor account",
    description:
      'Manage the Lusor workspace and its phones. "balance": the workspace, its plan and the credits left. "connect_phone": the link and short steps to connect the user\'s own iPhone or Android (needs platform; changes nothing). "catalog": the apps a Lusor Phone can install (search narrows it). "installs": the catalog installs on a phone (device_id). "install_app": installs a catalog app on a Lusor Phone (app_id, device_id). "add_phone", "remove_phone" and "wipe_phone" change the plan or erase a phone: without confirm: true they only return a preview with a preview_id and change nothing; show it to the user and call again with confirm: true and that preview_id only after the user agrees.',
    promptSnippet: "See the Lusor plan and credits, connect a phone, install catalog apps, add, remove or wipe a Lusor Phone",
    promptGuidelines: [
      "lusor_account add_phone, remove_phone and wipe_phone spend money or erase a phone. Call them first without confirm, show the user the preview, and call again with confirm: true and the preview's preview_id only after the user agrees in the chat.",
    ],
    parameters,
    outputSchema: AccountOutput,
    renderCall: (args, theme) =>
      renderCallLine(
        "lusor account",
        [args.action, args.platform ?? args.app_id ?? args.device_id, args.confirm && "confirmed"].filter(Boolean).join(" "),
        theme,
      ),
    renderResult: renderResultView,
    async execute(_call, params, signal) {
      cloudOnly("lusor_account", params.mode);
      if (params.action === "connect_phone") return connectPhone(params.platform);
      try {
        return await ACTION_HANDLERS[params.action](lusorClient(), params, signal);
      } catch (error) {
        throw failure(error);
      }
    },
  });
}

type Handler = (client: LusorClient, params: Params, signal: AbortSignal | undefined) => Promise<ToolResult>;

const ACTION_HANDLERS: Record<Exclude<Action, "connect_phone">, Handler> = {
  balance,
  catalog,
  installs,
  install_app: installApp,
  add_phone: addPhone,
  remove_phone: removePhone,
  wipe_phone: wipePhone,
};

function need<T>(value: T | undefined, name: string, action: Action): T {
  if (value === undefined || value === "") throw new Error(`Pass ${name} for ${action}.`);
  return value;
}

async function balance(client: LusorClient, _params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const options = { abortSignal: signal };
  const [me, plan] = await Promise.all([client.me.get(options), client.billing.getPlan(options)]);
  const workspaceId = me.data.workspaceId;
  const workspace = workspaceId ? (await client.workspaces.get({ workspaceId }, options)).data : undefined;
  const { plan: tier, creditsRemaining } = plan.data;
  return result(
    `${capitalize(tier)} plan, ${creditsRemaining} credits left`,
    [
      workspace ? `workspace: ${workspace.name} · id ${workspace.workspaceId}` : workspaceId ? `workspace id: ${workspaceId}` : "workspace: none bound to this key",
      `plan: ${tier}`,
      `credits left: ${creditsRemaining}`,
      `Add credits or change the plan in the Lusor app: ${APP_URL}`,
    ],
    { action: "balance", workspaceId: workspaceId ?? undefined, workspaceName: workspace?.name, plan: tier, creditsRemaining } satisfies AccountData,
  );
}

function connectPhone(platform: Params["platform"]): ToolResult {
  const chosen = need(platform, "platform (iphone or android)", "connect_phone");
  const guide = CONNECT_STEPS[chosen];
  const name = chosen === "iphone" ? "iPhone" : "Android phone";
  return result(
    `Connect your own ${name} to Lusor`,
    [
      `start here: ${guide.link}`,
      `full guide: ${guide.guide}`,
      "needs:",
      ...guide.needs.map((line) => `- ${line}`),
      "steps:",
      ...guide.steps.map((line, index) => `${index + 1}. ${line}`),
      "Connecting your own phone is free and changes nothing on the plan. Once it is connected, lusor_devices lists it.",
      "Without a phone to connect, a Lusor Phone is an Android phone in the cloud with no setup: lusor_account add_phone quotes it.",
    ],
    { action: "connect_phone", platform: chosen, link: guide.link, guide: guide.guide, needs: [...guide.needs], steps: [...guide.steps] } satisfies AccountData,
  );
}

async function catalog(client: LusorClient, params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const apps = (await client.catalog.listApps({}, { abortSignal: signal })).data;
  const words = params.search?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  const matches = apps.filter((app) => {
    const text = [app.display_name, app.package, app.developer, app.category].filter(Boolean).join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const shown = matches.slice(0, LIMITS.listLines);
  return result(
    `${matches.length} catalog apps${params.search ? ` matching "${params.search}"` : ""}`,
    [
      ...shown.map((app) => `- ${app.display_name} · ${app.package}${app.category ? ` · ${app.category}` : ""}${app.versionName ? ` · ${app.versionName}` : ""}`),
      matches.length > shown.length && `… ${matches.length - shown.length} more; narrow them with search.`,
      matches.length > 0 && 'Install one on a Lusor Phone with lusor_account action "install_app", app_id and device_id.',
    ],
    {
      action: "catalog",
      apps: matches.map((app) => ({
        package: app.package,
        name: app.display_name,
        developer: app.developer ?? undefined,
        category: app.category ?? undefined,
        version: app.versionName ?? undefined,
      })),
    } satisfies AccountData,
  );
}

async function installs(client: LusorClient, params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const deviceId = need(params.device_id, "device_id", "installs");
  const list = (await client.device(deviceId).installs.list({}, { abortSignal: signal })).data;
  const shown = list.slice(0, 50);
  return result(
    `${list.length} app installs on phone ${deviceId}`,
    [...shown.map(installLine), list.length > shown.length && `… ${list.length - shown.length} older installs not shown.`],
    { action: "installs", deviceId, installs: list.map(installData) } satisfies AccountData,
  );
}

async function installApp(client: LusorClient, params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const deviceId = need(params.device_id, "device_id", "install_app");
  const wanted = need(params.app_id, "app_id", "install_app").trim();
  const apps = (await client.catalog.listApps({}, { abortSignal: signal })).data;
  const app = apps.find((candidate) => candidate.package === wanted) ?? apps.find((candidate) => candidate.display_name.toLowerCase() === wanted.toLowerCase());
  if (!app) {
    const near = apps
      .filter((candidate) => `${candidate.display_name} ${candidate.package}`.toLowerCase().includes(wanted.toLowerCase()))
      .slice(0, 10)
      .map((candidate) => `${candidate.display_name} (${candidate.package})`);
    throw new Error(
      `${wanted} is not in the Lusor app catalog.${near.length ? ` Close matches: ${near.join("; ")}.` : ""} lusor_account action "catalog" lists the apps.`,
    );
  }
  const install = (
    await client.device(deviceId).installs.create({ "Idempotency-Key": crypto.randomUUID(), package: app.package }, { abortSignal: signal })
  ).data;
  return result(
    `Installing ${app.display_name} on phone ${deviceId}: ${install.status}`,
    [installLine(install), `Check progress with lusor_account action "installs" and device_id "${deviceId}". Do not start the same install again.`],
    { action: "install_app", deviceId, installs: [installData(install)] } satisfies AccountData,
  );
}

async function addPhone(client: LusorClient, params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const options = { abortSignal: signal };
  if (params.confirm) {
    if (params.quantity !== undefined || params.country !== undefined || params.connection !== undefined) {
      throw new Error("confirm buys exactly the quote the user agreed to: pass only preview_id with confirm: true. Nothing was bought.");
    }
    const previewId = confirmedPreview(params.preview_id, "add_phone");
    const workspaceId = await boundWorkspace(client, signal);
    const change = await settled(() => client.devices.deploy({ workspaceId, body: { previewId } }, options), PLAN_CHANGE_UNKNOWN);
    return result(
      change.data.paymentPending ? "The payment did not go through: nothing was bought" : "Lusor Phone bought",
      [
        `phones on the plan: ${change.data.quantity}`,
        `billing status: ${change.data.status}`,
        change.data.paymentPending
          ? `Complete the payment in the Lusor app (${APP_URL}); the phone is added once it is paid.`
          : "The new phone shows in lusor_devices within seconds and is ready in minutes.",
      ],
      {
        action: "add_phone",
        applied: !change.data.paymentPending,
        paymentPending: change.data.paymentPending,
        quantity: change.data.quantity,
        billingStatus: change.data.status,
      } satisfies AccountData,
    );
  }
  const country = params.country?.trim().toLowerCase();
  const quote = await client.devices.previewDeploy(
    {
      workspaceId: await boundWorkspace(client, signal),
      ...(params.quantity !== undefined ? { quantity: params.quantity } : {}),
      ...(country ? { internetExitCountry: country } : {}),
      ...(params.connection ? { internetConnection: params.connection } : {}),
    },
    options,
  );
  const phones = params.quantity ?? 1;
  const quoted = "internetConnection" in quote.data ? quote.data.internetConnection : undefined;
  const connection = typeof quoted === "string" && quoted ? quoted : (params.connection ?? "persistent");
  return previewResult(
    `Preview: add ${phones} Lusor Phone${phones === 1 ? "" : "s"}. Nothing has been bought`,
    quote.data,
    "add_phone",
    [`charged today to the saved card: ${money(quote.data.dueToday)}`],
    { connection },
  );
}

async function removePhone(client: LusorClient, params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const deviceId = need(params.device_id, "device_id", "remove_phone");
  const options = { abortSignal: signal };
  const handle = client.device(deviceId);
  if (params.confirm) {
    const previewId = confirmedPreview(params.preview_id, "remove_phone");
    const change = await settled(() => handle.remove({ body: { previewId } }, options), PLAN_CHANGE_UNKNOWN);
    return result(
      `Lusor Phone ${change.data.deviceId} removed`,
      [
        `phones on the plan: ${change.data.quantity}`,
        `billing status: ${change.data.status}`,
        "The phone stops taking tasks now and is being wiped and released.",
      ],
      {
        action: "remove_phone",
        applied: true,
        deviceId: change.data.deviceId,
        quantity: change.data.quantity,
        billingStatus: change.data.status,
      } satisfies AccountData,
    );
  }
  const phone = await lusorPhone(client, deviceId, "removed", signal);
  const quote = await handle.previewRemove({}, options);
  return previewResult(
    `Preview: remove ${phoneName(phone)}. Nothing has been removed`,
    quote.data,
    "remove_phone",
    [
      `phone: ${phoneName(phone)} · id ${phone.id}`,
      "Removing the phone wipes it for good: its apps, sign-ins and files cannot be recovered.",
      `credited to the account balance: ${money(quote.data.creditToday)}`,
    ],
    { deviceId: phone.id },
  );
}

async function wipePhone(client: LusorClient, params: Params, signal: AbortSignal | undefined): Promise<ToolResult> {
  const deviceId = need(params.device_id, "device_id", "wipe_phone");
  if (!params.confirm) {
    const workspaceId = await boundWorkspace(client, signal);
    const phone = await lusorPhone(client, deviceId, "wiped", signal);
    const previewId = crypto.randomUUID();
    const expiresAt = Date.now() + WIPE_PREVIEW_MS;
    for (const [id, preview] of wipePreviews) if (preview.expiresAt <= Date.now()) wipePreviews.delete(id);
    wipePreviews.set(previewId, { workspaceId, deviceId: phone.id, expiresAt });
    return result(
      `Preview: wipe ${phoneName(phone)}. Nothing has been wiped`,
      [
        `phone: ${phoneName(phone)} · id ${phone.id}`,
        "A wipe erases, for good:",
        ...WIPE_ERASES.map((line) => `- ${line}`),
        "The phone stays in the workspace and on the plan, and the plan does not change.",
        `preview_id: ${previewId} (expires ${new Date(expiresAt).toISOString()})`,
        `Tell the user what will be erased. Only after they agree, call lusor_account action "wipe_phone" with device_id "${phone.id}", confirm: true and preview_id "${previewId}" before it expires.`,
      ],
      {
        action: "wipe_phone",
        applied: false,
        deviceId: phone.id,
        preview: { previewId, expiresAt: new Date(expiresAt).toISOString(), erases: WIPE_ERASES },
      } satisfies AccountData,
    );
  }
  const previewId = confirmedPreview(params.preview_id, "wipe_phone");
  takeWipePreview(previewId, await boundWorkspace(client, signal), deviceId);
  const phone = await lusorPhone(client, deviceId, "wiped", signal);
  const wipe = await settled(
    () => client.device(deviceId).wipe({}, { abortSignal: signal, maxRetries: 0 }),
    "Do not wipe again: a second call wipes the phone a second time. The wipe's progress shows in the Lusor app.",
  );
  return result(
    `Wiping ${phoneName(phone)}`,
    [`attempt: ${wipe.data.attempt}`, "The wipe takes a few minutes. Do not call wipe_phone again for it."],
    { action: "wipe_phone", applied: true, deviceId: phone.id, attempt: wipe.data.attempt } satisfies AccountData,
  );
}

async function boundWorkspace(client: LusorClient, signal: AbortSignal | undefined): Promise<string> {
  const workspaceId = (await client.me.get({ abortSignal: signal })).data.workspaceId;
  if (!workspaceId) throw new Error("This API key is not bound to a workspace. Create a key inside a workspace in the Lusor app.");
  return workspaceId;
}

async function lusorPhone(client: LusorClient, deviceId: string, verb: string, signal: AbortSignal | undefined): Promise<Lusor.Device> {
  const phone = (await client.devices.list({}, { abortSignal: signal })).find((candidate) => candidate.id === deviceId);
  if (!phone) throw new Error(`No phone in this workspace has id ${deviceId}. lusor_devices lists the ids.`);
  if (phone.tier !== "cloud_managed") {
    throw new Error(`Only a Lusor Phone can be ${verb} here. ${phoneName(phone)} is the user's own phone; manage it in the Lusor app (${APP_URL}).`);
  }
  return phone;
}

function confirmedPreview(previewId: string | undefined, action: Action): string {
  if (previewId) return previewId;
  throw new Error(
    `confirm: true needs the preview_id of the preview the user agreed to. Call lusor_account action "${action}" without confirm first and show the preview. Nothing was changed.`,
  );
}

function takeWipePreview(previewId: string, workspaceId: string, deviceId: string): void {
  const preview = wipePreviews.get(previewId);
  const again = `Call lusor_account action "wipe_phone" with device_id "${deviceId}" and without confirm, show the user that preview, and confirm with its preview_id. Nothing was wiped.`;
  if (!preview) throw new Error(`preview_id ${previewId} is not an open wipe preview: it is unknown or was already used. ${again}`);
  if (preview.expiresAt <= Date.now()) {
    wipePreviews.delete(previewId);
    throw new Error(`preview_id ${previewId} has expired. ${again}`);
  }
  if (preview.workspaceId !== workspaceId || preview.deviceId !== deviceId) {
    throw new Error(`preview_id ${previewId} was issued for another phone or workspace, not phone ${deviceId}. ${again}`);
  }
  wipePreviews.delete(previewId);
}

const PLAN_CHANGE_UNKNOWN =
  "Check lusor_devices before anything else. Only if the change is not there, confirm again with the same preview_id: a preview applies at most once. Do not ask for a new quote.";

async function settled<T>(write: () => Promise<T>, next: string): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof LusorError && error.statusCode !== undefined && error.statusCode < 500) throw error;
    throw new Error(`${failure(error).message}\nThe outcome is unknown: the change may have gone through. ${next}`);
  }
}

function previewResult(
  summary: string,
  quote: Lusor.DeviceChangePreview,
  action: Action,
  lines: string[],
  target: { connection?: string; deviceId?: string },
): ToolResult {
  const { connection, deviceId } = target;
  const connectionLine =
    connection &&
    `Internet connection: ${connection}${connection === "persistent" ? " (static IP where the country has one)" : connection === "rotating" ? " (no static IP)" : ""}`;
  const persistentIp = "persistentIpQuantityChange" in quote ? quote.persistentIpQuantityChange : undefined;
  const persistentIpQuantityChange = typeof persistentIp === "number" && Number.isFinite(persistentIp) ? persistentIp : undefined;
  return result(
    summary,
    [
      ...lines,
      `phones on the plan after the change: ${quote.quantity}`,
      `next full invoice: ${money(quote.totalAtRenewal)}`,
      inboxLine(quote.inboxQuantityChange),
      persistentIpLine(persistentIpQuantityChange),
      quote.internetExitCountry && `Internet exit country: ${quote.internetExitCountry}`,
      connectionLine,
      `preview_id: ${quote.previewId} (expires ${new Date(quote.expiresAt * 1000).toISOString()})`,
      `Show this to the user. Only after they agree, call lusor_account action "${action}" with confirm: true and preview_id "${quote.previewId}"${action === "remove_phone" ? " and the same device_id" : ""} before it expires.`,
    ],
    {
      action,
      applied: false,
      deviceId,
      preview: {
        previewId: quote.previewId,
        expiresAt: new Date(quote.expiresAt * 1000).toISOString(),
        quantity: quote.quantity,
        dueTodayCents: quote.dueToday,
        creditTodayCents: quote.creditToday,
        totalAtRenewalCents: quote.totalAtRenewal,
        internetExitCountry: quote.internetExitCountry ?? undefined,
        internetConnection: connection,
        inboxQuantityChange: quote.inboxQuantityChange,
        persistentIpQuantityChange,
      },
    } satisfies AccountData,
  );
}

function inboxLine(change: number | undefined): string | undefined {
  if (!change) return undefined;
  const count = Math.abs(change);
  const addresses = `${count} Lusor Inbox email address${count === 1 ? "" : "es"}`;
  return change > 0
    ? `paid Lusor Inbox addresses: +${count}. Each Lusor Phone includes one email address; after the change the workspace has more addresses than phones, so ${addresses} become${count === 1 ? "s" : ""} a paid monthly add-on, included in the next full invoice.`
    : `paid Lusor Inbox addresses: -${count}. Each Lusor Phone includes one email address, so ${addresses} the workspace now pays for monthly become${count === 1 ? "s" : ""} included.`;
}

function persistentIpLine(change: number | undefined): string | undefined {
  if (!change) return undefined;
  const count = Math.abs(change);
  const ips = `${count} Persistent IP${count === 1 ? "" : "s"}`;
  return change > 0
    ? `paid Persistent IPs: +${count}. Each Lusor Phone includes one Persistent IP; after the change the workspace has more Persistent IPs than phones, so ${ips} become${count === 1 ? "s" : ""} a paid monthly add-on, included in the next full invoice.`
    : `paid Persistent IPs: -${count}. Each Lusor Phone includes one Persistent IP, so ${ips} the workspace now pays for monthly become${count === 1 ? "s" : ""} included.`;
}

function installData(install: Lusor.AppInstall) {
  return { package: install.package, status: install.status, error: install.error_class ?? undefined, updatedAt: install.updated_at };
}

function installLine(install: Lusor.AppInstall): string {
  return `- ${install.package} · ${install.status}${install.error_class ? ` · error: ${install.error_class}` : ""} · updated ${install.updated_at}`;
}

function phoneName(phone: Lusor.Device): string {
  return phone.name?.trim() || phone.id;
}

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function capitalize(word: string): string {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}
