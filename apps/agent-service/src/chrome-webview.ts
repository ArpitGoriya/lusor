
import type { StructuredNode } from "@lusor/format";
import type { JevAnswer, JevImage, JevQuestion } from "@lusor/local/checker";

export const CHROME_PACKAGE = "com.android.chrome";
export const CHROME_URL_BAR = "com.android.chrome:id/url_bar";
export const CHROME_ID = "com.android.chrome:id/";

export const WEB_ADDRESS = /^https?:\/\/[^\s\x00-\x1f\x7f'"`\\<>$]+$/i;

export function webAddress(raw: string): { href: string } | { refused: string } {
  const at = raw.trim();
  if (/[\s\x00-\x1f\x7f]/.test(at)) return { refused: "holds a space or control character" };
  let url: URL;
  try {
    url = new URL(at);
  } catch {
    return { refused: "is not a web address" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { refused: "is not an http or https address" };
  if (url.username || url.password) return { refused: "carries a user name or password, which this call never sends" };
  if (url.href.length > 2_048) return { refused: "is longer than 2,048 characters" };
  if (!WEB_ADDRESS.test(url.href)) return { refused: "holds a quote, backslash or $, which the phone's command cannot carry" };
  return { href: url.href };
}

export interface WebPageElement { ident: string; label: string; desc: string }

export const BLANK_PAGE = "about:blank";
const URL_POLL_MS = 1_000;
const barOf = (els: readonly WebPageElement[]) => els.find((e) => e.ident === CHROME_URL_BAR)?.label.trim() ?? "";

export function barAddress(text: string): string {
  const t = text.trim();
  return /^(\S+)\. /.exec(t)?.[1] ?? t;
}
export const pageNodes = (els: readonly WebPageElement[]) => els.filter((e) => !e.ident.startsWith(CHROME_ID) && (e.label || e.desc).trim());

const CHROME_ERROR_CODE = /^(?:(?:NET::)?ERR_|DNS_PROBE_)[A-Z0-9_]+$/;
const CHROME_PAGE_IDS = new Set(["reload-button", "details-button"]);
const CHROME_OFFLINE_ID = "cancel-save-page-button";

export function soleCode(lines: readonly string[]): string | null {
  const codes = new Set(lines.map((t) => t.trim()).filter((t) => CHROME_ERROR_CODE.test(t)));
  return codes.size === 1 ? [...codes][0]! : null;
}

const loadFailed = (code: string, href: string) => `page_load_failed: ${code} (${href})`;

function chromeErrorCode(els: readonly WebPageElement[]): string | null {
  if (els.some((e) => e.ident === CHROME_OFFLINE_ID)) return "ERR_INTERNET_DISCONNECTED";
  const code = soleCode(pageNodes(els).map((e) => e.label.trim()));
  return code && els.some((e) => CHROME_PAGE_IDS.has(e.ident)) ? code : null;
}

export async function chromePageLoad(
  href: string,
  timeoutMs: number,
  io: {
    read(): Promise<readonly WebPageElement[]>;
    errorCode?: (els: readonly WebPageElement[]) => string | null;
    send(address: string): Promise<{ ok: boolean; text?: string }>;
    now(): number;
    sleep(ms: number): Promise<void>;
  },
): Promise<{ loaded: boolean; shown: string; bar: string; refused?: string; failed?: string }> {
  const until = io.now() + timeoutMs;
  let bar = "", shown = "";
  let last: readonly WebPageElement[] = [];
  const readUntil = async (done: (els: readonly WebPageElement[]) => boolean) => {
    for (;;) {
      const els = await io.read();
      bar = barOf(els);
      shown = barAddress(bar);
      last = els;
      if (done(els)) return true;
      if (io.now() >= until) return false;
      await io.sleep(URL_POLL_MS);
    }
  };
  const step = async (address: string, done: (els: readonly WebPageElement[]) => boolean) => {
    const sent = await io.send(address);
    if (!sent.ok) return { loaded: false, shown, bar, refused: sent.text ?? "" };
    return (await readUntil(done)) ? null : { loaded: false, shown, bar };
  };
  const opened = (await step(BLANK_PAGE, () => shown === BLANK_PAGE))
    ?? (await step(href, (els) => shown !== "" && shown !== BLANK_PAGE && pageNodes(els).length > 0));
  if (opened) return opened;
  const code = (io.errorCode ?? chromeErrorCode)(last);
  return code ? { loaded: false, shown, bar, failed: loadFailed(code, href) } : { loaded: true, shown, bar };
}

export interface ChromeRecoveryDeps<B extends { nodes: StructuredNode[] }> {
  read(like: B, signal?: AbortSignal): Promise<B | null>;
  shot(signal?: AbortSignal): Promise<JevImage | null>;
  ask(purpose: string, images: Record<string, JevImage>, questions: Record<string, JevQuestion>, signal?: AbortSignal): Promise<Record<string, JevAnswer>>;
  verb(verb: string, params: Record<string, unknown>, signal?: AbortSignal): Promise<boolean>;
  openUrl(bundle: B, url: string, signal?: AbortSignal): Promise<boolean>;
  sleep(ms: number, signal?: AbortSignal): Promise<boolean>;
  log(fields: Record<string, unknown>): void;
}

export interface ChromeRecovery<B> {
  recover(bundle: B, signal?: AbortSignal): Promise<B>;
  reset(): void;
}
