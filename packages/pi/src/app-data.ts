import type { ImageContent } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Lusor } from "@lusor/sdk";
import { Type, type Static } from "typebox";
import { lusorClient, sendJson } from "./client.ts";
import {
  LIMITS,
  clip,
  credits,
  failure,
  json,
  links,
  renderCallLine,
  renderResultView,
  result,
  showScreenshot,
  type ToolResult,
} from "./format.ts";
import { cloudOnly, isLocal, runLusor, targetArgs } from "./local.ts";
import { cloudOnlyMode, defined, device, mode, oneOf, taskId, waitSeconds, wdaUrl } from "./params.ts";
import { CrawlOutput, MapOutput, ScrapeOutput, SearchOutput, type CrawlData, type MapData, type ScrapeData, type SearchData } from "./schemas.ts";
import { isRecord, LocalCrawl, LocalScrape, readResponse, SearchStatus } from "./responses.ts";
import { emitRexStatus, localRexDevice, syncRexPane } from "./rex.ts";
import { track } from "./task.ts";

const ADDRESS =
  "An app address, app://<app>/<path>: the app's name (settings, amazon) or its package or bundle id, then each screen's name in lowercase with dashes (app://settings/general/about). lusor_map lists an app's known addresses.";

export function registerAppData(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "lusor_map",
    label: "Lusor map",
    description:
      "List the known screens of an app as app:// addresses, best match first. It answers at once and never touches a phone: the addresses come from earlier runs in this workspace plus Lusor's base map. An app no run has visited answers an empty list; scrape or crawl it first.",
    promptSnippet: "List an app's known app:// screen addresses (no phone needed)",
    parameters: Type.Object({
      url: Type.String({ description: "The app, app://<app>. A path (app://settings/general) keeps only the addresses under it." }),
      search: Type.Optional(Type.String({ description: "Keep only addresses whose name or path contains these words." })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 500, description: "The most addresses to return." })),
      mode: cloudOnlyMode,
    }),
    outputSchema: MapOutput,
    renderCall: (args, theme) => renderCallLine("lusor map", [args.url, args.search && `"${args.search}"`].filter(Boolean).join(" "), theme),
    renderResult: renderResultView,
    async execute(_call, params, signal) {
      cloudOnly("lusor_map", params.mode);
      const client = lusorClient();
      let map: Lusor.MapResult;
      try {
        map = await client.map(params.url, defined({ search: params.search, limit: params.limit }), { abortSignal: signal });
      } catch (error) {
        throw failure(error);
      }
      const shown = map.links.slice(0, LIMITS.listLines);
      return result(
        `${map.links.length} known screens for ${params.url} (${map.coverage.recorded} from your runs, ${map.coverage.base} from the base map)`,
        [
          map.message,
          ...shown.map((link) => `- ${link.url}${link.title ? ` · ${link.title}` : ""}`),
          map.links.length > shown.length && `… ${map.links.length - shown.length} more; narrow them with search.`,
        ],
        { url: params.url, links: map.links, coverage: map.coverage, message: map.message } satisfies MapData,
      );
    },
  });

  pi.registerTool({
    name: "lusor_scrape",
    label: "Lusor scrape",
    description:
      "Read one screen of an app on a phone and return it as markdown, as JSON fields a schema asks for, or as a screenshot. Lusor opens the app, follows the address step by step and scrolls the page to its end (max_screens caps it). With id instead of url it reads a scrape already started, and starts nothing. In local mode the scrape runs to its end in the call and returns markdown or a screenshot.",
    promptSnippet: "Read one app screen on a phone as markdown, JSON or a screenshot",
    parameters: Type.Object({
      url: Type.Optional(Type.String({ description: `${ADDRESS} An https web page also works on Android.` })),
      formats: Type.Optional(
        Type.Array(oneOf(["markdown", "json", "screenshot"], "markdown (default), json (needs schema) or screenshot."), {
          description: "What to return. Defaults to markdown, or to json when schema is given.",
        }),
      ),
      schema: Type.Optional(
        Type.Record(Type.String(), Type.Unknown(), { description: "JSON Schema of the fields to read off the screen. Implies the json format." }),
      ),
      device,
      max_screens: Type.Optional(Type.Integer({ minimum: 1, description: "The most screens to read while scrolling (default 10). 1 reads only the first screen." })),
      fresh_launch: Type.Optional(Type.Boolean({ description: "Stop the app and launch it cold before following the address." })),
      read: Type.Optional(oneOf(["hybrid", "screen"], "How the screen is read: hybrid (default) or screen.")),
      wait_seconds: waitSeconds,
      id: taskId("lusor_scrape"),
      mode,
      wda_url: wdaUrl,
    }),
    outputSchema: ScrapeOutput,
    renderCall: (args, theme) => renderCallLine("lusor scrape", args.url ?? (args.id && `id ${args.id}`), theme),
    renderResult: renderResultView,
    async execute(_call, params, signal, onUpdate) {
      if (isLocal(params)) return localScrape(params, signal);
      const client = lusorClient();
      return track({
        id: params.id,
        tool: "lusor_scrape",
        label: "Scrape",
        waitSeconds: params.wait_seconds,
        signal,
        onUpdate,
        start: async () => {
          if (!params.url) throw new Error("Pass url to read a screen, or id to read a scrape already started.");
          const started = await client.startScrape(
            {
              url: params.url,
              formats: scrapeFormats(params.formats, params.schema),
              ...defined({ device: params.device, maxScreens: params.max_screens, freshLaunch: params.fresh_launch, read: params.read }),
            },
            { abortSignal: signal },
          );
          return { id: started.id, liveViewUrl: started.liveViewUrl };
        },
        read: (scrapeId, readSignal) => client.getScrapeStatus(scrapeId, { abortSignal: readSignal }),
        running: (scrape) => scrape.status === "processing",
        liveViewUrl: (scrape) => scrape.liveViewUrl,
        present: (id, status, finished) => scrapeResult(id, status, finished, signal),
      });
    },
  });

  pi.registerTool({
    name: "lusor_crawl",
    label: "Lusor crawl",
    description:
      "Read many pages of an app: start at an app address, read that page, then open each row and tab that leads to another page, within limit and max_depth, and read each one. It only reads: it never taps a switch or a row that buys, sends, posts, deletes or follows. Crawls take minutes; the call returns the crawl's id when its wait ends, and calling again with id waits more or pages through the results with offset. In local mode the crawl runs to its end in the call, and its id pages through its results with offset.",
    promptSnippet: "Crawl an app's pages on a phone and return each page as markdown",
    parameters: Type.Object({
      url: Type.Optional(Type.String({ description: `The page to start at. ${ADDRESS}` })),
      limit: Type.Optional(Type.Integer({ minimum: 1, description: "The most pages to return, the start page included (default 10)." })),
      max_depth: Type.Optional(
        Type.Integer({ minimum: 0, description: "How many steps from the start page to open pages, a row or a tab being one step (default 2). 0 reads only the start page." }),
      ),
      include_paths: Type.Optional(
        Type.Array(Type.String(), { description: "Regular expressions; only rows and tabs whose address path matches one are opened." }),
      ),
      exclude_paths: Type.Optional(
        Type.Array(Type.String(), { description: "Regular expressions; rows and tabs whose address path matches one are skipped." }),
      ),
      device,
      wait_seconds: waitSeconds,
      id: taskId("lusor_crawl"),
      offset: Type.Optional(Type.Integer({ minimum: 0, description: "With id: the first page to show, counting from 0, to page through a long result." })),
      mode,
      wda_url: wdaUrl,
    }),
    outputSchema: CrawlOutput,
    renderCall: (args, theme) => renderCallLine("lusor crawl", args.url ?? (args.id && `id ${args.id}`), theme),
    renderResult: renderResultView,
    async execute(_call, params, signal, onUpdate) {
      if (isLocal(params)) return localCrawl(params, signal);
      const client = lusorClient();
      return track({
        id: params.id,
        tool: "lusor_crawl",
        label: "Crawl",
        waitSeconds: params.wait_seconds,
        signal,
        onUpdate,
        intervalMs: 5000,
        start: async () => {
          if (!params.url) throw new Error("Pass url to start a crawl, or id to read a crawl already started.");
          const started = await client.startCrawl(
            params.url,
            defined({
              limit: params.limit,
              maxDiscoveryDepth: params.max_depth,
              includePaths: params.include_paths,
              excludePaths: params.exclude_paths,
              device: params.device,
            }),
            { abortSignal: signal },
          );
          return { id: started.id, liveViewUrl: started.liveViewUrl };
        },
        read: (crawlId, readSignal) => client.getCrawlStatus(crawlId, { abortSignal: readSignal }),
        running: (crawl) => crawl.status === "scraping",
        liveViewUrl: (crawl) => crawl.liveViewUrl,
        present: (id, status, finished) => crawlResult(id, status, finished, params.offset ?? 0),
      });
    },
  });

  pi.registerTool({
    name: "lusor_search",
    label: "Lusor search",
    description:
      "Search a video app on a phone and watch the videos it finds: Lusor types the query into the app's own search, opens the video results and reads each video from the screen (account, caption, likes, comments, scenes). app is tiktok, instagram or youtube. Where search is not open to the workspace yet the API answers 400 unsupported_format.",
    promptSnippet: "Search a video app on a phone and read the videos it finds",
    parameters: Type.Object({
      query: Type.Optional(Type.String({ minLength: 1, maxLength: 200, description: "What to type into the app's search." })),
      app: Type.Optional(Type.String({ description: "The app to search: tiktok, instagram or youtube." })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50, description: "The most videos to watch (default 10)." })),
      device,
      wait_seconds: waitSeconds,
      id: taskId("lusor_search"),
      mode: cloudOnlyMode,
    }),
    outputSchema: SearchOutput,
    renderCall: (args, theme) =>
      renderCallLine("lusor search", args.id ? `id ${args.id}` : [args.app, args.query && `"${args.query}"`].filter(Boolean).join(" "), theme),
    renderResult: renderResultView,
    async execute(_call, params, signal, onUpdate) {
      cloudOnly("lusor_search", params.mode);
      const client = lusorClient();
      return track({
        id: params.id,
        tool: "lusor_search",
        label: "Search",
        waitSeconds: params.wait_seconds,
        signal,
        onUpdate,
        start: async () => {
          if (!params.query || !params.app) throw new Error("Pass query and app to start a search, or id to read a search already started.");
          const body = { query: params.query, app: params.app, ...defined({ limit: params.limit, device: params.device }) };
          const started = await sendJson(client, "POST", "/v1/search", body, signal);
          if (!isRecord(started) || typeof started.id !== "string") throw new Error("The search started but its id did not come back. Do not start it again.");
          return { id: started.id, liveViewUrl: typeof started.liveViewUrl === "string" ? started.liveViewUrl : undefined };
        },
        read: async (searchId, readSignal) => {
          const body = await sendJson(client, "GET", `/v1/search/${encodeURIComponent(searchId)}`, undefined, readSignal);
          return readResponse(SearchStatus, body, `Search ${searchId}`);
        },
        running: (search) => search.status === "processing",
        liveViewUrl: (search) => search.liveViewUrl,
        present: searchResult,
      });
    },
  });
}

interface LocalScrapeParams {
  url?: string;
  formats?: string[];
  schema?: Record<string, unknown>;
  device?: string;
  wda_url?: string;
  max_screens?: number;
  fresh_launch?: boolean;
  read?: string;
  id?: string;
}

async function localScrape(params: LocalScrapeParams, signal: AbortSignal | undefined): Promise<ToolResult> {
  if (params.id) throw new Error("A local scrape runs to its end within one lusor_scrape call, so there is no scrape to read by id. Pass url to read the screen again.");
  if (!params.url) throw new Error("Pass url to read a screen.");
  if (params.schema || params.formats?.includes("json")) throw new Error("JSON fields need Lusor Cloud. A local scrape returns markdown and screenshot.");
  if (params.fresh_launch) throw new Error("fresh_launch works on Lusor Cloud only. A local scrape opens the app where it was left.");
  const formats = params.formats?.length ? params.formats : ["markdown"];
  const read = params.read ?? (formats.includes("screenshot") ? "hybrid" : undefined);
  const rexDevice = localRexDevice(params);
  if (rexDevice) syncRexPane({ device: rexDevice, reuseKey: "pi", force: true });
  emitRexStatus("working", `Local scrape ${params.url}`);
  try {
    const { body } = await runLusor(
      [
        "scrape",
        `--formats=${formats.join(",")}`,
        ...(read ? [`--read=${read}`] : []),
        ...(params.max_screens !== undefined ? [`--max-screens=${params.max_screens}`] : []),
        ...targetArgs(params),
        "--",
        params.url,
      ],
      signal,
    );
    const scrape = readResponse(LocalScrape, body, "lusor scrape");
    emitRexStatus(scrape.status === "completed" ? "done" : "error", `Local scrape ${scrape.status}`);
    return scrapeResult(scrape.metadata?.scrapeId ?? "local", scrape, true, signal, true);
  } catch (error) {
    emitRexStatus("error", "Local scrape failed");
    throw error;
  }
}

const LOCAL_CRAWLS_KEPT = 5;
const localCrawls = new Map<string, Static<typeof LocalCrawl>>();

interface LocalCrawlParams {
  url?: string;
  limit?: number;
  max_depth?: number;
  include_paths?: string[];
  exclude_paths?: string[];
  device?: string;
  wda_url?: string;
  id?: string;
  offset?: number;
}

async function localCrawl(params: LocalCrawlParams, signal: AbortSignal | undefined): Promise<ToolResult> {
  if (params.id) {
    const kept = localCrawls.get(params.id);
    if (!kept) throw new Error(`Local crawl ${params.id} is not held in this Pi session. Run the crawl again with url.`);
    return crawlResult(params.id, kept, true, params.offset ?? 0);
  }
  if (!params.url) throw new Error("Pass url to start a crawl.");
  if (params.include_paths || params.exclude_paths) throw new Error("include_paths and exclude_paths work on Lusor Cloud only.");
  const rexDevice = localRexDevice(params);
  if (rexDevice) syncRexPane({ device: rexDevice, reuseKey: "pi", force: true });
  emitRexStatus("working", `Local crawl ${params.url}`);
  try {
    const { body } = await runLusor(
      [
        "crawl",
        ...(params.limit !== undefined ? [`--limit=${params.limit}`] : []),
        ...(params.max_depth !== undefined ? [`--max-depth=${params.max_depth}`] : []),
        ...targetArgs(params),
        "--",
        params.url,
      ],
      signal,
    );
    const crawl = readResponse(LocalCrawl, body, "lusor crawl");
    emitRexStatus(crawl.status === "completed" ? "done" : "error", `Local crawl ${crawl.status}`);
    if (crawl.id) {
      localCrawls.set(crawl.id, crawl);
      for (const old of [...localCrawls.keys()].slice(0, -LOCAL_CRAWLS_KEPT)) localCrawls.delete(old);
    }
    return crawlResult(crawl.id ?? "local", crawl, true, params.offset ?? 0);
  } catch (error) {
    emitRexStatus("error", "Local crawl failed");
    throw error;
  }
}

function scrapeFormats(names: string[] | undefined, schema: Record<string, unknown> | undefined): Lusor.ScrapeFormat[] {
  const wanted = new Set(names?.length ? names : [schema ? "json" : "markdown"]);
  if (schema) wanted.add("json");
  if (wanted.has("json") && !schema) throw new Error("The json format needs a schema: pass schema with the fields to read.");
  const formats: Lusor.ScrapeFormat[] = [];
  if (wanted.has("markdown")) formats.push("markdown");
  if (wanted.has("screenshot")) formats.push("screenshot");
  if (schema) formats.push({ type: "json", schema });
  return formats;
}

async function scrapeResult(
  id: string,
  status: Lusor.ScrapeTaskStatus | Static<typeof LocalScrape>,
  finished: boolean,
  signal: AbortSignal | undefined,
  local = false,
): Promise<ToolResult> {
  const base = { id, status: status.status, finished, liveViewUrl: status.liveViewUrl } satisfies ScrapeData;
  if (!finished) {
    return result(
      `Scrape ${id} is still ${status.status}`,
      [`Call lusor_scrape with id "${id}" to keep waiting. Do not start it again.`, status.liveViewUrl && `live view: ${status.liveViewUrl}`],
      base,
    );
  }
  if (status.status !== "completed") {
    return {
      ...result(`Scrape ${id} ${status.status}`, [status.error ?? undefined], { ...base, error: status.error ?? undefined } satisfies ScrapeData),
      isError: true,
    };
  }
  const meta = status.metadata && "scrapeId" in status.metadata ? status.metadata : undefined;
  const images: ImageContent[] = [];
  const { line: screenshot, ...shot } = await showScreenshot(status.screenshot, images, signal, local);
  return result(
    `Scrape ${id} completed${meta?.title ? `: ${meta.title}` : ""}`,
    [
      meta && `url: ${meta.url}`,
      meta?.screensRead !== undefined && `screens read: ${meta.screensRead}${meta.reachedEnd === false ? " (not to the end of the page)" : ""}`,
      meta?.unverified?.length && `not shown on screen: ${meta.unverified.join(", ")}`,
      credits(meta?.creditsUsed),
      screenshot,
      status.screenshots?.length && `screenshots: ${status.screenshots.length} screens`,
      status.json ? `json:\n${json(status.json)}` : undefined,
      status.markdown && `markdown:\n${clip(status.markdown, LIMITS.markdown)}`,
    ],
    {
      ...base,
      ...shot,
      url: meta?.url,
      title: meta?.title,
      markdown: status.markdown,
      json: status.json,
      screenshots: links(status.screenshots),
      screensRead: meta?.screensRead,
      reachedEnd: meta?.reachedEnd,
      unverified: meta?.unverified,
      creditsUsed: meta?.creditsUsed,
    } satisfies ScrapeData,
    images,
  );
}

function crawlResult(id: string, status: Static<typeof LocalCrawl>, finished: boolean, offset: number): ToolResult {
  const pages = status.data;
  const lines: string[] = [];
  let used = 0;
  let next = offset;
  for (; next < pages.length; next += 1) {
    const page = pages[next];
    if (!page) throw new Error(`Crawl ${id} returned no page at offset ${next}.`);
    const meta = page.metadata;
    const block = [
      `## ${next + 1}. ${meta.title ?? meta.url}`,
      `${meta.url} · depth ${meta.depth} · ${meta.screensRead} screens${meta.reachedEnd ? "" : " · not read to the end"}`,
      page.warning && `warning: ${page.warning}`,
      page.markdown && clip(page.markdown, LIMITS.crawlPage),
    ]
      .filter(Boolean)
      .join("\n");
    if (lines.length > 0 && used + block.length > LIMITS.crawlTotal) break;
    lines.push(block);
    used += block.length;
  }
  const state = finished ? status.status : `still ${status.status}`;
  const data: CrawlData = {
    id,
    status: status.status,
    finished,
    completed: status.completed,
    total: status.total,
    creditsUsed: status.creditsUsed,
    error: status.error ?? undefined,
    liveViewUrl: status.liveViewUrl,
    stoppedAt: status.stoppedAt,
    pages: pages.slice(offset, next).map(({ markdown, warning, metadata }) => ({
      url: metadata.url,
      title: metadata.title,
      depth: metadata.depth,
      screensRead: metadata.screensRead,
      reachedEnd: metadata.reachedEnd,
      handle: metadata.handle,
      markdown,
      warning,
    })),
    offset,
    nextOffset: next < pages.length ? next : undefined,
    totalPages: pages.length,
  };
  return {
    ...result(
      `Crawl ${id} ${state}: ${status.completed} pages, ${status.creditsUsed} credits`,
      [
        status.error && `error: ${status.error}`,
        status.stoppedAt && `stopped at ${status.stoppedAt.url}`,
        !finished && `Call lusor_crawl with id "${id}" to keep waiting. Do not start it again.`,
        !finished && status.liveViewUrl && `live view: ${status.liveViewUrl}`,
        pages.length > 0 && offset >= pages.length && `No pages from offset ${offset}; the crawl has ${pages.length}.`,
        ...lines,
        next < pages.length && `Showing pages ${offset + 1} to ${next} of ${pages.length}. Next: lusor_crawl with id "${id}" and offset ${next}.`,
      ],
      data,
    ),
    ...(finished && status.status !== "completed" ? { isError: true } : {}),
  };
}

function searchResult(id: string, status: Static<typeof SearchStatus>, finished: boolean): ToolResult {
  const base = { id, status: status.status, finished, liveViewUrl: status.liveViewUrl } satisfies SearchData;
  if (!finished) {
    return result(
      `Search ${id} is still ${status.status}`,
      [`Call lusor_search with id "${id}" to keep waiting. Do not start it again.`, status.liveViewUrl && `live view: ${status.liveViewUrl}`],
      base,
    );
  }
  if (status.status !== "completed") {
    return {
      ...result(`Search ${id} ${status.status}`, [status.error ?? undefined], { ...base, error: status.error ?? undefined } satisfies SearchData),
      isError: true,
    };
  }
  const videos = status.videos ?? [];
  const lines = videos.map((video, index) =>
    [
      `${index + 1}. ${video.handle ?? "unknown account"}${[video.likes && `${video.likes} likes`, video.comments && `${video.comments} comments`].filter(Boolean).map((s) => ` · ${s}`).join("")}`,
      video.caption && `   ${clip(video.caption.replace(/\s+/g, " "), 400)}`,
      video.scenes?.length && `   scenes: ${clip(video.scenes.join("; "), 400)}`,
      video.answer && `   answer: ${clip(video.answer, 400)}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return result(
    `Search ${id} completed: ${videos.length} videos`,
    [
      status.warning && `warning: ${status.warning}`,
      credits(status.metadata?.creditsUsed),
      status.recordingUrl && `recording: ${status.recordingUrl}`,
      clip(lines.join("\n"), LIMITS.markdown),
    ],
    {
      ...base,
      videos: videos.map((video) => ({
        handle: video.handle ?? undefined,
        caption: video.caption ?? undefined,
        likes: video.likes ?? undefined,
        comments: video.comments ?? undefined,
        scenes: video.scenes,
        answer: video.answer ?? undefined,
      })),
      warning: status.warning,
      creditsUsed: status.metadata?.creditsUsed,
      recordingUrl: status.recordingUrl,
    } satisfies SearchData,
  );
}
