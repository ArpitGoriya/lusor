import type { ArtifactStore } from "./artifact-store.js";
import type { ScrapeDocument } from "./scrape.js";

function scrapePictureKey(sessionId: string, index: number): string {
  return `sessions/${sessionId}/scrape/${index}.png`;
}

const PNG_DATA_URL = "data:image/png;base64,";

async function storeOne(store: ArtifactStore, sessionId: string, key: string, picture: string, at: string): Promise<void> {
  const copyId = await store.register("screenshot", sessionId, key, at);
  if (copyId === null || copyId === undefined) throw new Error(`${key}: its history copy was not registered`);
  try {
    const put = await store.put(key, Buffer.from(picture.slice(PNG_DATA_URL.length), "base64"), "image/png",
      { signal: AbortSignal.timeout(30_000), retry: false });
    if (!put.ok) throw new Error(`the picture store answered ${put.status}`);
  } catch (error) {
    await store.complete(copyId, true).catch(() =>
      console.warn(`[scrape] ${JSON.stringify({ key, receipt: "unresolved" })}`));
    throw error;
  }
  await store.complete(copyId, true).catch(() => console.warn(`[scrape] ${JSON.stringify({ key, receipt: "unresolved" })}`));
}

export async function storeScrapePictures<D extends Pick<ScrapeDocument, "screenshot" | "screenshots">>(
  sessionId: string,
  document: D,
  store: ArtifactStore | null,
  at = new Date().toISOString(),
  firstIndex = 0,
): Promise<D & Pick<ScrapeDocument, "screenshotKey" | "screenshotKeys">> {
  const { screenshot, screenshots } = document;
  if (screenshot === undefined && screenshots === undefined) return document;
  if (!store) return document;
  const pictures = screenshots ?? [screenshot!];
  if (screenshot !== undefined && pictures[0] !== screenshot) return document;
  if (!pictures.every((p) => p.startsWith(PNG_DATA_URL))) return document;
  const keys = pictures.map((_, index) => scrapePictureKey(sessionId, firstIndex + index));
  const results = await Promise.allSettled(pictures.map((picture, index) => storeOne(store, sessionId, keys[index]!, picture, at)));
  const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failed) {
    console.warn(`[scrape] ${JSON.stringify({ session_id: sessionId, pictures: "inline",
      reason: failed.reason instanceof Error ? failed.reason.message : String(failed.reason) })}`);
    return document;
  }
  const { screenshot: _inline, screenshots: _inlineAll, ...rest } = document;
  return {
    ...rest,
    ...(screenshot !== undefined ? { screenshotKey: keys[0]! } : {}),
    ...(screenshots !== undefined ? { screenshotKeys: keys } : {}),
  } as D & Pick<ScrapeDocument, "screenshotKey" | "screenshotKeys">;
}
