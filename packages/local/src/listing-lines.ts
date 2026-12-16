import { createHash } from "node:crypto";
import type { JevAnswer, JevImage, JevQuestion } from "./checker.js";
import { JEV_YES } from "./frame-box.js";
import { pixelsBelowKey } from "./image-regions.js";
import { lineKey, listingLines, wordsFrame, type LineKind, type LineKinds, type ListingLine, type ListingView } from "./listing-tree.js";

const LINE_KINDS: Record<LineKind, string> = {
  page: "a list item that opens its own page when tapped",
  info: "a list item that only shows information, opening no page",
  header: "a section header or label, including one that folds or unfolds its section",
  control: "a dropdown, filter, tab, search field or button",
  covered: "a list item partly hidden under a button or bar drawn over it",
  other: "text outside the list, such as a map pin, street or place name on a map, or background label",
};

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

/** A line is named by its first drawn line, which a wrapped title continues ("Chicken Caesar Salad" of "… Salad Wrap"). Where
 *  more items on the screen start with the same words, the kind is asked of this one by its place among them from the top
 *  (`nth` of `of`); its crop shows this one. */
const lineQuestions = (words: string, crop: string, nth = 1, of = 1): Record<"kind" | "named" | "crop", JevQuestion> => ({
  kind: { type: "choice", criteria: LINE_KINDS, instructions: of > 1
    ? `In image \`screen\`, ${of} items have text starting with '${words}'. What is the ${ORDINALS[nth - 1] ?? `number ${nth}`} of them from the top?`
    : `In image \`screen\`, what is the item whose text starts with '${words}'?` },
  named: { type: "noul", instructions: `In image \`screen\`, is there an item whose text starts with '${words}' visible?` },
  crop: { type: "noul", instructions: `Is the element in the middle of image \`${crop}\` the item whose text starts with '${words}'?` },
});

function lineWindow(f: readonly [number, number, number, number], size: { width: number; height: number }): [number, number, number, number] {
  const cx = f[0] + f[2] / 2, cy = f[1] + f[3] / 2;
  const bw = Math.min(Math.max(f[2] + 16, 70), 400);
  const bh = Math.min(Math.max(f[3] + 16, 70, bw / 3), 200);
  const w = Math.max(bw, bh / 3);
  const x0 = Math.max(0, cx - w / 2), y0 = Math.max(0, cy - bh / 2);
  return [x0, y0, Math.min(size.width, cx + w / 2) - x0, Math.min(size.height, cy + bh / 2) - y0];
}

/** Lines per request: three questions and one crop each, the most questions one request carries (12). */
const LINES_PER_ASK = 4;

type LineAsk = (purpose: string, images: Record<string, JevImage>, questions: Record<string, JevQuestion>, signal?: AbortSignal) => Promise<Record<string, JevAnswer>>;
type LineCrop = (image: JevImage, frames: Record<string, readonly [number, number, number, number]>, signal?: AbortSignal) => Promise<Record<string, JevImage> | null>;

export function lineChecker(ask: LineAsk, crop: LineCrop, platform: "ios" | "android"): (view: ListingView, signal?: AbortSignal) => Promise<LineKinds> {
  const frames = new Map<string, Map<string, LineKind | null>>();
  const titleCheck = async (view: ListingView, lines: Array<{ line: ListingLine; i: number }>, signal?: AbortSignal): Promise<Record<string, number>> => {
    const windows = Object.fromEntries(lines.flatMap(({ line, i }) => {
      const title = wordsFrame(view, line.frame, line.words);
      return title ? [[`title${i}`, lineWindow(title, view.size)]] : [];
    }));
    if (!Object.keys(windows).length) return {};
    const images = (await crop(view.shot, windows, signal)) ?? {}, qs: Record<string, JevQuestion> = {};
    for (const { line, i } of lines) if (images[`title${i}`]) qs[`t${i}`] = lineQuestions(line.words, `title${i}`).crop;
    if (!Object.keys(qs).length) return {};
    const a = await ask(`lines again: ${view.title || "untitled"}`, images, qs, signal);
    return Object.fromEntries(Object.keys(qs).map((k) => [k, a[k]?.noul ?? 0]));
  };
  const frameKeys = new WeakMap<JevImage, Promise<string | undefined>>();
  return async (view, signal) => {
    let key = frameKeys.get(view.shot);
    if (!key && platform === "android" && view.statusBarEnd !== undefined) {
      key = pixelsBelowKey(view.shot, view.statusBarEnd);
      frameKeys.set(view.shot, key);
    }
    const frame = (await key) ?? createHash("sha1").update(view.shot.data).digest("hex");
    const known = frames.get(frame) ?? new Map<string, LineKind | null>();
    frames.set(frame, known);
    const all = listingLines(view, platform);
    const unknown = all.filter((l) => !known.has(lineKey(l)));
    if (unknown.length) {
      const crops = (await crop(view.shot, Object.fromEntries(unknown.map((l, i) => [`crop${i}`, lineWindow(l.frame, view.size)])), signal)) ?? {};
      const asks: Array<Array<{ line: ListingLine; i: number }>> = [];
      unknown.forEach((line, i) => { if (i % LINES_PER_ASK === 0) asks.push([]); asks.at(-1)!.push({ line, i }); });
      await Promise.all(asks.map(async (group) => {
        const images: Record<string, JevImage> = { screen: view.shot }, qs: Record<string, JevQuestion> = {};
        for (const { line, i } of group) {
          const c = crops[`crop${i}`];
          if (c) images[`crop${i}`] = c;
          const same = all.filter((l) => l.words === line.words);
          const q = lineQuestions(line.words, `crop${i}`, same.indexOf(line) + 1, same.length);
          qs[`k${i}`] = q.kind;
          qs[`n${i}`] = q.named;
          if (c) qs[`c${i}`] = q.crop;
        }
        const a = await ask(`lines: ${view.title || "untitled"}`, images, qs, signal);
        const answered = group.map(({ line, i }) => {
          const choice = a[`k${i}`]?.choice, named = a[`n${i}`]?.noul ?? 0;
          return { line, i, kind: choice && choice in LINE_KINDS && named >= JEV_YES ? choice as LineKind : null, inCrop: a[`c${i}`]?.noul ?? 0 };
        });
        const again = await titleCheck(view, answered.filter((x) => x.kind === "page" && x.inCrop < JEV_YES && crops[`crop${x.i}`]), signal);
        for (const { line, i, kind, inCrop } of answered) known.set(lineKey(line), kind && (inCrop >= JEV_YES || (again[`t${i}`] ?? 0) >= JEV_YES) ? kind : null);
      }));
    }
    return (l) => known.get(lineKey(l)) ?? undefined;
  };
}
