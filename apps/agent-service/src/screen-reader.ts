import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import type { StructuredNode } from "@lusor/format";
import type { JevAnswer, JevImage, JevQuestion } from "@lusor/local/checker";
import type { DeviceDriver, ScreenReadReply } from "@lusor/local/device-driver";
import type { Located, Shot } from "@lusor/local/interact-core";
import type { JudgeUsageSink } from "@lusor/local/judge";
import type { ListingRead, ListingView } from "@lusor/local/listing-tree";
import type { DeviceCall, DeviceElement, DeviceHooks, DeviceRead, DeviceTarget, NextHint, Resolution, Selector } from "./extensions/device-tools.js";
import type { ChromeRecovery, ChromeRecoveryDeps, WebPageElement } from "./chrome-webview.js";
import type { IconCache } from "./icon-naming.js";
import type { ScrapeElement } from "./scrape.js";

/** One screen element in tap units, as the device script reads it (a DeviceElement plus where it came from). */
export interface ScreenElement {
  ref?: string;
  index: null;
  label: string;
  desc: string;
  ident: string;
  cls: string;
  frame: [number, number, number, number];
  src: "screen";
  value: string;
  on: boolean | null;
  type: "row" | "switch" | "button" | "icon" | "back" | "key" | "text";
  lines?: string[];
}

export interface ScreenView {
  seq: number;
  at: number;
  els: ScreenElement[];
  reads: ListingRead[];
  text: string;
  app: string;
  title: string;
  shot: JevImage;
  verified?: true;
  still?: true;
  size: { width: number; height: number };
  statusBarEnd?: number;
  pending: Promise<ScreenView> | null;
  covered: boolean;
  ms: Record<string, number>;
}

export interface ScreenReaderDeps {
  platform: "android" | "ios";
  readScreen: DeviceDriver["readScreen"];
  workspaceId: string;
  sessionId: string;
  capture(signal: AbortSignal, opts: { settle: boolean | "required" | "transition"; newerThanMs?: number }): Promise<Captured | null>;
  taken?(shot: JevImage, takenAtMs: number): void;
  pointSize?(): { width: number; height: number } | null;
  seq(): number;
  maxAgeMs: number;
  blocked(): boolean;
  cache: IconCache;
  onUsage: JudgeUsageSink | null;
  stop?: AbortSignal;
  chargeEveryCall?: boolean;
  app?(): string | undefined;
  ask?(purpose: string, images: Record<string, JevImage>, questions: Record<string, JevQuestion>, signal: AbortSignal): Promise<Record<string, JevAnswer>>;
  project(text: string): string;
  now?: () => number;
}

export type Captured = JevImage & {
  at?: number;
  takenAtMs?: number;
  originMs?: number;
  frameAgeMs?: number;
  displaySize?: { width: number; height: number };
  settled?: true;
};

type ScreenAsk = (purpose: string, images: Record<string, JevImage>, qs: Record<string, JevQuestion>) => Promise<Record<string, JevAnswer>>;
type ScreenConfirm = { verdict: "agree" | "hidden"; named: number | null; crop: number | null };

export interface ScreenReader {
  read(signal: AbortSignal, fresh?: boolean | "verified" | { after: number }, opts?: { crawl?: true; ocrOnly?: true; noBanner?: true; settle?: true }): Promise<ScreenView>;
  readCrop(image: JevImage, signal?: AbortSignal): Promise<ScreenReadReply | null>;
  confirm(el: ScreenElement, ask: ScreenAsk): Promise<ScreenConfirm>;
  confirmFresh(el: ScreenElement, ask: ScreenAsk, signal?: AbortSignal): Promise<ScreenConfirm>;
  current(): ScreenView | null;
  names(signal: AbortSignal): Promise<ScreenView | null>;
  size(): { width: number; height: number } | null;
  settle(maxMs?: number): Promise<void>;
  cancel(): void;
  lastFrame(): Buffer | null;
  toListing(view: ScreenView): ListingView;
  crawlListing(signal: AbortSignal, fresh: boolean | "verified", onRead: (view: ScreenView) => Promise<void>): Promise<ListingView>;
}

/** What a device run gives its screen targeter. */
export interface ScreenTargetHost {
  readonly hooks: DeviceHooks;
  readonly screen: NonNullable<DeviceHooks["screen"]>;
  now(): number;
  read(ctx: ExtensionToolContext, signal: AbortSignal): Promise<DeviceRead>;
  shot(signal: AbortSignal): Promise<Shot>;
  adopt(read: DeviceRead): DeviceRead;
  walk(hit: (read: DeviceRead) => boolean, signal: AbortSignal, ctx: ExtensionToolContext, from: DeviceRead, verb: DeviceCall["verb"]):
    Promise<{ read: DeviceRead | null; scrolls: number; feed?: string }>;
  confirm(verb: DeviceCall["verb"], el: DeviceElement, signal: AbortSignal, taken?: Promise<Shot>): Promise<Located>;
  current(): DeviceRead | null;
  pageMove(dir: "up" | "down", signal: AbortSignal, ctx: ExtensionToolContext): Promise<{ moved: boolean; text: string }>;
  tap(verb: DeviceCall["verb"], at: { x: number; y: number }, signal: AbortSignal, ctx: ExtensionToolContext): Promise<void>;
  hint(sel: Selector, ctx: ExtensionToolContext, signal: AbortSignal): Promise<{ error: string; next: NextHint } | null>;
  visible(sel: Selector, shot: Shot, ctx: ExtensionToolContext, signal: AbortSignal): Promise<Resolution>;
  stopped(verb: string): Error;
}

/** Device verbs resolved on the screen reader's listing. */
export interface ScreenTargeter {
  /** Null: the verb resolves its selector as it does without a listing. */
  target(verb: "tap" | "longTap" | "fill", sel: Selector, timeout: number, signal: AbortSignal, ctx: ExtensionToolContext):
    Promise<{ target: DeviceTarget; find_ms: number; noul: number | null; scrolls: number } | null>;
  reveal(sel: Selector, signal: AbortSignal, ctx: ExtensionToolContext): Promise<number>;
  here(sel: Selector, signal: AbortSignal, ctx: ExtensionToolContext, fresh: boolean, verb: string): Promise<Resolution>;
  read(signal: AbortSignal, fresh: boolean, verb: string): Promise<DeviceRead>;
  backPoint(signal: AbortSignal): Promise<{ x: number; y: number } | null>;
  /** A Back tap point from the elements already read; `listed` says whether they list a back at all. */
  backPointFrom(els: readonly DeviceElement[], signal: AbortSignal): Promise<{ point: { x: number; y: number } | null; listed: boolean }>;
  gotoStep(step: number, name: string, timeout: number, signal: AbortSignal, ctx: ExtensionToolContext,
    seen?: { tapped: boolean; missing: boolean }): Promise<{ find_ms: number; noul: number | null; scrolls: number; source: "screen" | "tree" }>;
  textContent(sel: Selector, signal: AbortSignal): Promise<string>;
  count(sel: Selector, signal: AbortSignal): Promise<number>;
}

export interface ScreenReaderProvider {
  create(deps: ScreenReaderDeps): ScreenReader;
  targeter(host: ScreenTargetHost): ScreenTargeter;
  confirmName(e: ScreenElement): string;
  sendCheckTree(els: readonly ScreenElement[]): string;
  safeIconName(name: string): boolean;
  chromePage(): PictureChromePage;
  chromeRecovery?<B extends { nodes: StructuredNode[] }>(deps: ChromeRecoveryDeps<B>): ChromeRecovery<B>;
  navBack(els: readonly ScrapeElement[], size: { width: number; height: number }, maxY: number): ScrapeElement | null;
  isNavBackText(el: ScrapeElement, size: { width: number; height: number }): boolean;
}

/** One Chrome page load read from screen listings: the address bar picked from them, and the error page they show. */
export interface PictureChromePage {
  map(els: ReadonlyArray<{ label: string; frame: readonly [number, number, number, number] }>, height: number): WebPageElement[];
  errorCode(els: readonly WebPageElement[]): string | null;
}

let provider: ScreenReaderProvider | null = null;

/** With none registered, no screen reader is created and a session reads the UI tree. */
export function registerScreenReaderProvider(next: ScreenReaderProvider | null): void {
  provider = next;
}

export const hasScreenReaderProvider = (): boolean => provider !== null;
export const createScreenReader = (deps: ScreenReaderDeps): ScreenReader | null => provider?.create(deps) ?? null;
export const createScreenTargeter = (host: ScreenTargetHost): ScreenTargeter | null => provider?.targeter(host) ?? null;
export const confirmName = (e: ScreenElement): string => (provider ? provider.confirmName(e) : e.label.trim());
export const sendCheckTree = (els: readonly ScreenElement[]): string => (provider ? provider.sendCheckTree(els) : "");
export const safeIconName = (name: string): boolean => (provider ? provider.safeIconName(name) : true);
export const createPictureChromePage = (): PictureChromePage | null => provider?.chromePage() ?? null;
export const createChromeWebViewRecovery = <B extends { nodes: StructuredNode[] }>(deps: ChromeRecoveryDeps<B>): ChromeRecovery<B> | null =>
  provider?.chromeRecovery?.(deps) ?? null;
export const screenNavBack = (els: readonly ScrapeElement[], size: { width: number; height: number }, maxY: number): ScrapeElement | null =>
  provider?.navBack(els, size, maxY) ?? null;
export const isScreenNavBackText = (el: ScrapeElement, size: { width: number; height: number }): boolean =>
  provider?.isNavBackText(el, size) ?? false;
