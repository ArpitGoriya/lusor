import { judgeMode, type JudgeImage } from "@lusor/local/judge";
import {
  buildTransferInput, fieldNameFromId, localId, positionalName, transferOutcome, transferRow,
  type TransferForm,
} from "@lusor/local/transfer-readback";
import {
  buildSendCheckInput, buildSendExtractInput, sendExtractOutcome, type SendExtractOutcome,
  sendCheckVerdict, sendRefusalText, sendCheckTaskFits, openedFromScreen, foundBySearch, type ReadScreen,
  screenTrailText,
} from "@lusor/local/judge-steering";
import { confirmName, type ScreenElement } from "../../screen-reader.js";
import { fastScreen } from "@lusor/local/tap-pick";
import { isEnter, refusedSendRetry, sendLikeCall, sendTarget, type SendTarget } from "@lusor/local/send-guard";
import type { SendGateRefusal } from "../../screen-guard.js";
import type { IndexedElement } from "./elements.js";
import type { MobileSession } from "./session.js";

export function createSendGate(mobile: MobileSession) {
  const {
    egress, config, console, SEND_CACHE_MAX_AGE_MS, sendScreens, extract, screenshotsBlocked,
    sendScreenPkgs, judge,
  } = mobile;

  let sendRefusals = 0;
  const refusedSendTargets: SendTarget[] = [];
  const sendLike = (verb: string, params: Record<string, unknown>, tree: string, element?: Parameters<typeof sendLikeCall>[3]): string | null => {
    const send = sendLikeCall(verb, params, egress.project(tree), egress.project(element));
    return send ?? refusedSendRetry(refusedSendTargets, verb, params, egress.project(tree));
  };
  const SCREEN_UNREAD_TEXT = "The screen could not be read just now (the device may be reconnecting), so this call was not run. " +
    "Read the screen again with device_snapshot before you retry it.";
  const SCREEN_READ_FAILED_TEXT = "The screen could not be read from the screenshot just now. Read the screen again before you act on it.";
  const SEND_CHECK_MAX_WAIT_MS = 8_000;
  const sendApproved = new Set<string>();
  async function refuseSend(kind: "no" | "unsure" | "error" | "stale" | "mismatch" | "long_task" | "searched", answer?: { choice?: string; p?: number }, mismatch?: { task: string; screen: string }): Promise<string> {
    sendRefusals++;
    const fields = { judge: "send_check", session_id: config.session_id, verdict: kind, refusals: sendRefusals, ...(answer ? { answer } : {}) };
    console.info(`[judge] ${JSON.stringify(fields)}`);
    mobile.journalJudgeVerdict("lusor-judge-done-check", fields);
    return sendRefusalText(kind, sendRefusals, mismatch);
  }
  let readScreenNow: ((signal?: AbortSignal) => Promise<boolean>) | undefined = async (signal) => {
    const result = await mobile.captureUiViaSidecar({ ui: true }, signal);
    if (!result.ok) return false;
    await mobile.commitCaptureSideEffects(result.bundle);
    return true;
  };
  type FreshScreen = { listing: string; covered: boolean; unnamedBefore: boolean; unsafeIcons: ScreenElement[] };
  let freshScreenRead: ((signal?: AbortSignal) => Promise<FreshScreen | null>) | undefined;
  const unsafeIconCall = (verb: string, params: Record<string, unknown>, { unnamedBefore, unsafeIcons }: FreshScreen): string | null => {
    if ((unnamedBefore || unsafeIcons.length) && isEnter(verb, params)) return "Enter";
    if (verb !== "tap" || params.x === undefined || params.y === undefined) return null;
    const x = Number(params.x), y = Number(params.y);
    const icon = unsafeIcons.find(({ frame: [l, t, w, h] }) => x >= l && x <= l + w && y >= t && y <= t + h);
    return icon ? `icon ${confirmName(icon)}` : null;
  };
  let readTreeNow: ((signal?: AbortSignal) => Promise<string | null>) | undefined = async (signal) => {
    const result = await mobile.captureUiViaSidecar({ ui: true }, signal);
    if (!result.ok || !result.bundle.elements.trim()) return null;
    await mobile.commitCaptureSideEffects(result.bundle);
    return result.bundle.elements;
  };
  async function hostedSendGate(verb: string, params: Record<string, unknown>, signal: AbortSignal | undefined): Promise<SendGateRefusal | null> {
    const refused = (text: string): SendGateRefusal => ({ content: [{ type: "text" as const, text }], details: { error: true, reason: "destination_unconfirmed" }, isError: true });
    const young = mobile.sendTreeFresh && mobile.lastReadTree !== null && performance.now() - mobile.lastReadAtMs < SEND_CACHE_MAX_AGE_MS;
    if (young && sendLike(verb, params, mobile.lastReadTree!) === null) return null;
    const screenReader = await mobile.screenReaderFor(signal);
    const fresh = screenReader ? await freshScreenRead?.(signal).catch(() => null) ?? null : null;
    const enterJudged = fresh?.unnamedBefore === true && isEnter(verb, params);
    const tree = screenReader ? (fresh && (fresh.covered || enterJudged) ? fresh.listing : null) : await readTreeNow?.(signal).catch(() => null);
    if (!tree || !tree.trim()) {
      const androidBack = config.platform === "android" && verb === "key" && Number(params.keyCode) === 4;
      if (androidBack && fresh?.listing.trim() && sendLike(verb, params, fresh.listing) === null) return null;
      mobile.sendTreeFresh = false;
      if (mobile.lastReadTree !== null && sendLike(verb, params, mobile.lastReadTree) === null && sendLikeCall(verb, params, "") === null) {
        return { content: [{ type: "text" as const, text: SCREEN_UNREAD_TEXT }], details: { error: true, reason: "screen_unread" }, isError: true };
      }
      return refused(await refuseSend("error"));
    }
    const action = sendLike(verb, params, tree) ?? (fresh ? unsafeIconCall(verb, params, fresh) : null);
    if (!action) return null;
    const refusal = await sendDestinationRefusal(`${verb} on ${JSON.stringify(action)}`, tree, signal);
    if (!refusal) return null;
    const target = sendTarget(verb, params, egress.project(tree));
    if (target) { refusedSendTargets.push(target); if (refusedSendTargets.length > 32) refusedSendTargets.shift(); }
    return refused(refusal);
  }
  const SEND_EXTRACT_MAX_WAIT_MS = 2_500;
  type SendExtractRun = { outcome: SendExtractOutcome | null; latencyMs: number | null; doneAt: number };
  const extractSession = new AbortController();
  async function runSendExtract(action: string, tree: string, signal: AbortSignal | undefined): Promise<SendExtractRun> {
    try {
      if (extractSession.signal.aborted) return { outcome: null, latencyMs: null, doneAt: performance.now() };
      const input = buildSendExtractInput(egress.project(mobile.judgeTask), egress.project(action), egress.project(tree), screenTrailText(egress.project(mobile.screenTrail)), egress.project(sendScreens.slice(0, -1)));
      const result = await extract("send_extract", input.fields, input.state, {
        signal: AbortSignal.any([extractSession.signal, ...(signal ? [signal] : [])]), timeoutMs: SEND_EXTRACT_MAX_WAIT_MS, logFields: { session_id: config.session_id }, onUsage: mobile.onJudgeUsage,
      });
      return { outcome: result ? sendExtractOutcome(result, input) : null, latencyMs: result?.latencyMs ?? null, doneAt: performance.now() };
    } catch {
      return { outcome: null, latencyMs: null, doneAt: performance.now() };
    }
  }
  function logSendExtract(mode: string, run: SendExtractRun, clef: string, clefAt: number, acted: boolean, openedFrom: boolean): void {
    const o = run.outcome;
    const fields = {
      judge: "send_extract", session_id: config.session_id, mode, clef, ok: o !== null,
      ...(o ? {
        compare: o.compare.result, kind: o.compare.kind, refuses: o.refuses,
        task_found: o.taskRecipient !== null, screen_found: o.screenDestination !== null,
        task_p_null: o.taskPNull, screen_p_null: o.screenPNull,
      } : {}),
      acted, opened_from: openedFrom, latency_ms: run.latencyMs, added_ms: Math.max(0, Math.round(run.doneAt - clefAt)),
    };
    console.info(`[judge] ${JSON.stringify(fields)}`);
    mobile.journalJudgeVerdict("lusor-judge-shadow", { ...fields, task_recipient: o?.taskRecipient ?? null, screen_destination: o?.screenDestination ?? null });
  }
  let transferForm: TransferForm | null = null;
  let transferImage: { image: JudgeImage; screen: string } | null = null;
  const TRANSFER_READBACK_MAX_WAIT_MS = 8_000;
  function noteTransferTyped(element: IndexedElement | undefined, typed: string, append: boolean, readBack: IndexedElement | undefined): void {
    if (judgeMode("TRANSFER_READBACK") === "off" || mobile.sessionHasSecrets || !element) return;
    const text = append ? (readBack?.text ?? "") : typed;
    const id = localId(element.resource_id);
    if (!transferForm) {
      if (!text.trim()) return;
      const shot = screenshotsBlocked() ? null : transferImage;
      const sources = sendScreens.filter((t) => !(id && t.includes(`id="${id}"`)) && !(shot && fastScreen(t) === shot.screen));
      if (sources.length === 0 && !shot) return;
      transferForm = { fields: new Map(), ids: new Set(), sources, image: shot?.image ?? null };
      transferPositions.clear();
      transferOrder.length = 0;
    }
    const name = transferFieldName(element, [typed, text, readBack?.text ?? ""]);
    if (id) transferForm.ids.add(id);
    if (text.trim()) {
      if (!transferOrder.includes(name)) transferOrder.push(name);
      if (transferForm.fields.has(name) || transferOrder[transferOrder.length - 1] === name) {
        transferForm.fields.set(name, text);
      } else {
        const fields = transferForm.fields;
        transferForm.fields = new Map<string, string>();
        for (const field of transferOrder) {
          const value = field === name ? text : fields.get(field);
          if (value !== undefined) transferForm.fields.set(field, value);
        }
      }
    } else transferForm.fields.delete(name);
  }
  function forgetTransferField(element: IndexedElement | undefined): void {
    if (!transferForm || !element) return;
    transferForm.fields.delete(transferFieldName(element, []));
  }
  const transferPositions = new Map<string, string>();
  const transferOrder: string[] = [];
  function transferFieldName(element: IndexedElement, values: string[]): string {
    const fromId = fieldNameFromId(element.resource_id).trim();
    if (fromId) return fromId;
    const label = (element.content_desc ?? "").trim();
    const contents = new Set([element.text, ...values].map((v) => v.trim()).filter(Boolean));
    if (label && label.length <= 40 && !contents.has(label)) return label;
    const at = `${element.bounds.left},${element.bounds.top},${element.bounds.right},${element.bounds.bottom}`;
    let name = transferPositions.get(at);
    if (!name) transferPositions.set(at, (name = positionalName(transferPositions.size + 1)));
    return name;
  }
  let transferInFlight = false;
  let transferSkipped = 0;
  async function runTransferReadback(form: TransferForm, saved: string): Promise<void> {
    if (form.fields.size < 2 || mobile.sessionHasSecrets) return;
    if (transferInFlight) {
      transferSkipped++;
      console.info(`[judge] ${JSON.stringify({ judge: "transfer_readback", session_id: config.session_id, skipped: "in_flight", skipped_total: transferSkipped })}`);
      return;
    }
    transferInFlight = true;
    try {
      const input = buildTransferInput(egress.project(form), egress.project(saved));
      if (Object.keys(input.saved.fields).length < 2) return;
      const opts = {
        signal: extractSession.signal, timeoutMs: TRANSFER_READBACK_MAX_WAIT_MS,
        logFields: { session_id: config.session_id }, onUsage: mobile.onJudgeUsage,
      };
      const [source, savedRead] = await Promise.all([
        Object.keys(input.source.fields).length
          ? extract("transfer_source", input.source.fields, input.source.state, { ...opts, ...(input.image ? { image: input.image } : {}) })
          : Promise.resolve(null),
        extract("transfer_saved", input.saved.fields, input.saved.state, opts),
      ]);
      if (!source && !savedRead) return;
      const o = transferOutcome(source, savedRead, input);
      const fields = {
        judge: "transfer_readback", session_id: config.session_id, mode: judgeMode("TRANSFER_READBACK"), source_pick: input.sourcePick, image: input.withImage,
        fields: o.fields.length, source_differs: o.sourceDiffers, saved_differs: o.savedDiffers, missing: o.missing,
      };
      console.info(`[judge] ${JSON.stringify(fields)}`);
      mobile.journalJudgeVerdict("lusor-judge-shadow", { ...fields, checks: o.fields.map(transferRow) });
    } catch (error) {
      console.warn("[mobile-use] transfer read-back skipped:", String(error).slice(0, 200));
    } finally {
      transferInFlight = false;
    }
  }
  async function sendDestinationRefusal(action: string, tree: string, signal: AbortSignal | undefined): Promise<string | null> {
    if (!sendCheckTaskFits(egress.project(mobile.judgeTask))) return refuseSend("long_task");
    const extractMode = judgeMode("SEND_EXTRACT");
    const extraction = extractMode === "shadow" || extractMode === "on" ? runSendExtract(action, tree, signal) : null;
    let clefAt = performance.now();
    let openedFrom: ReadScreen | null = null;
    const shadow = (clef: string) => { clefAt = performance.now(); void extraction?.then((run) => logSendExtract(extractMode, run, clef, clefAt, false, openedFrom !== null)); };
    const refuse = async (kind: "no" | "unsure" | "error", answer?: { choice?: string; p?: number }) => { shadow(kind); return refuseSend(kind, answer); };
    const callSignal = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(SEND_CHECK_MAX_WAIT_MS)]);
    try {
      const image = await mobile.postActionFrame(callSignal);
      const current = sendScreens.length > 0 && fastScreen(sendScreens.at(-1)!) === fastScreen(tree);
      const run = extraction && current ? await extraction : null;
      openedFrom = run ? openedFromScreen(run.outcome, sendScreens.map((t, i) => ({ tree: egress.project(t), pkg: sendScreenPkgs[i] ?? "" }))) : null;
      const searched = run !== null && foundBySearch(run.outcome, sendScreens.map((t) => egress.project(t)));
      const { state, questions } = buildSendCheckInput(egress.project(mobile.judgeTask), egress.project(action), egress.project(tree), Boolean(image), screenTrailText(egress.project(mobile.screenTrail)), egress.project(sendScreens.slice(0, -1)), egress.project(openedFrom));
      const verdict = await judge("send_check", questions, state, {
        signal: callSignal, timeoutMs: SEND_CHECK_MAX_WAIT_MS, logFields: { session_id: config.session_id },
        onUsage: mobile.onJudgeUsage, ...(image ? { image } : {}),
      });
      if (!verdict) return refuse("error");
      const v = sendCheckVerdict(verdict.answers);
      const a = (verdict.answers as { destination_is_intended?: { choice?: string; probabilities?: Record<string, number> } }).destination_is_intended;
      const answer = { ...(a?.choice ? { choice: a.choice } : {}), ...(a?.choice && a.probabilities ? { p: a.probabilities[a.choice] } : {}) };
      if (v === "yes" && searched) {
        clefAt = performance.now();
        logSendExtract(extractMode, run!, v, clefAt, true, openedFrom !== null);
        return refuseSend("searched", answer);
      }
      if (v === "yes") {
        if (extractMode !== "on" || !extraction) { shadow(v); return null; }
        clefAt = performance.now();
        const run = await extraction;
        const refuses = run.outcome?.refuses === true;
        logSendExtract(extractMode, run, v, clefAt, refuses, openedFrom !== null);
        if (!refuses) return null;
        return refuseSend("mismatch", undefined, { task: run.outcome!.taskRecipient!, screen: run.outcome!.screenDestination! });
      }
      return refuse(v, answer);
    } catch {
      return refuse("error");
    }
  }

  return {
    sendLike, refuseSend, hostedSendGate, transferPositions, transferOrder, runTransferReadback,
    sendApproved, refusedSendTargets, extractSession, SCREEN_READ_FAILED_TEXT, forgetTransferField,
    noteTransferTyped,
    get transferForm() { return transferForm; },
    set transferForm(value: typeof transferForm) { transferForm = value; },
    get sendRefusals() { return sendRefusals; },
    set sendRefusals(value: typeof sendRefusals) { sendRefusals = value; },
    get transferImage() { return transferImage; },
    set transferImage(value: typeof transferImage) { transferImage = value; },
    get freshScreenRead() { return freshScreenRead; },
    set freshScreenRead(value: typeof freshScreenRead) { freshScreenRead = value; },
    get readScreenNow() { return readScreenNow; },
    set readScreenNow(value: typeof readScreenNow) { readScreenNow = value; },
    get readTreeNow() { return readTreeNow; },
    set readTreeNow(value: typeof readTreeNow) { readTreeNow = value; },
  };
}
