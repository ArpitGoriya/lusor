import { Type } from "typebox";
import { reportsNoAttempt, NO_ATTEMPT_BOUNCE } from "@lusor/local/judge-steering";
import { SECURE_ASK_OFFER, secretAskSentences, withoutSecretAsks } from "../../chat-secret-ask.js";
import { codedFailure } from "../../task-error.js";
import {
  composesAnswer, schemaEnumValues, unreadCells,
  unsupportedAnswerValues, unsupportedTextValues, unsupportedValues,
  withoutJunkLedgerRows,
} from "@lusor/local/row-grounding";
import { isFailedRowStatus, schemaKeys, shapeResultTable } from "@lusor/local/result-table";
import { ProgressField, type ProgressFieldInput } from "./arguments.js";
import { TOOL_SNIPPETS } from "./prompt.js";
import { notePendingFailure } from "./registry.js";
import {
  stripUnknownDoneEvidenceKeys, parseDoneEvidence, DONE_EVIDENCE_HINT, type DoneEvidence,
  coerceModelRowsStatus, normalizeRows, answerValue, strayDoneAnswer,
} from "./answers.js";
import type { MobileSession } from "./session.js";

export function registerDone(mobile: MobileSession): void {
  const {
    config, registerToolMU, processProgressField, streamStillDown, stopForStream, STREAM_STOP,
    doneState, journal, typedTaskRefusal, readEvidence, journalJudgeVerdict, extractState,
    markLedgerRunBoundary, writeEvent, requestTerminalVideoStop, buildCompletionResult,
    resolveAwakeable, console, assembleLedgerRows, dropRepeatedLedgerRows, mergeLedgerAndModelRows,
    secretAskBounce, egress,
  } = mobile;

  async function resolveCompletedDone(summaryText: string): Promise<void> {
    const failSnapshotFlush = (error: string, stopVideo: boolean): never => {
      const message = codedFailure(
        "action_failed",
        `session snapshot could not be persisted (${error}); refusing to expose unpersisted snapshot refs`,
      );
      doneState.completed = false;
      doneState.summary = undefined;
      extractState.extractions = [];
      extractState.schema = undefined;
      extractState.labels = undefined;
      extractState.kind = undefined;
      extractState.tableTitle = undefined;
      extractState.summary = undefined;
      extractState.outputMode = "unofficial";
      extractState.answer = undefined;
      if (stopVideo) requestTerminalVideoStop();
      if (config.completion_awakeable_id) {
        notePendingFailure(config.completion_awakeable_id, { message, failureClass: "action_failed" });
      }
      try {
        mobile.abortRun?.();
      } catch {}
      throw new Error(message);
    };
    const flushed = mobile.flushPromptSnapshotFloor?.();
    if (flushed && !flushed.ok) failSnapshotFlush(flushed.error, true);
    if (!mobile.awakeableResolved && config.completion_awakeable_id) {
      const seqBeforeBuild = mobile.interactEngine?.snapshotSeq ?? 0;
      let successResult: Awaited<ReturnType<typeof buildCompletionResult>>;
      try {
        successResult = await buildCompletionResult("completed", summaryText);
      } finally {
        requestTerminalVideoStop();
      }
      if ((mobile.interactEngine?.snapshotSeq ?? 0) > seqBeforeBuild) {
        const postBuildFlush = mobile.flushPromptSnapshotFloor?.();
        if (postBuildFlush && !postBuildFlush.ok) failSnapshotFlush(postBuildFlush.error, false);
      }
      try {
        await resolveAwakeable(
          config.control_url,
          config.completion_awakeable_id,
          successResult,
        );
        mobile.awakeableResolved = true;
      } catch (e) {
        console.error("[mobile-use] Failed to resolve awakeable on done:", e);
      }
    } else {
      requestTerminalVideoStop();
    }
  }

  const doneIsOfficial = config.output_schema !== null;
  const doneParameters = doneIsOfficial
    ? Type.Object({
        answer: Type.Unsafe<unknown>({
          ...(config.output_schema as Record<string, unknown>),
          description:
            (config.output_schema as Record<string, unknown>)?.description as string | undefined
            ?? "Final structured answer matching the OUTPUT CONTRACT JSON Schema.",
        }),
        reasoning: Type.String({
          description: "Brief reasoning explaining why the answer satisfies the user's request.",
        }),
        progress: ProgressField,
      })
    : Type.Object({
        summary: Type.String({
          description: "Final answer for the user, in plain sentences that lead with the result",
        }),
        kind: Type.Optional(Type.String({
          description:
            'The table\'s kind: "lookup", "action" or "list". "lookup": the user asked for facts; one row per fact, in the order asked, as ' +
            '{field, value} ("field" names the fact as the user would, e.g. "iOS version"). "action": the user asked ' +
            "you to do something; one row per step, in the order done, as {step, result}. \"list\": the user asked " +
            "for items; one row per item, in on-screen order, with the columns you name in `schema`. When the task " +
            "names a column (e.g. answer), use list with that column.",
        })),
        title: Type.Optional(Type.String({
          description: "A short name for the table (≤60 characters, e.g. 'Unread emails'); it names the user's download.",
        })),
        schema: Type.Optional(Type.Array(Type.Union([
          Type.String(),
          Type.Object({ key: Type.String(), label: Type.Optional(Type.String()) }),
        ]), {
          description:
            "list only: the columns, in order, the identifying column first (e.g. name). Each is a row key or " +
            "{key, label}: the label is the header the user reads, in sentence case, ≤20 characters. Aim for at " +
            "most 4; more than 7 are dropped. Put a link in its own `url` column. Never list lusor_status: the " +
            "status column is always added last.",
        })),
        rows: Type.Optional(Type.Array(Type.Unknown(), {
          description:
            "The result rows, REQUIRED (≥1; a list with no matching items may send []). Cells are plain text " +
            'or numbers, no markdown, ≤80 characters. Each row carries `lusor_status` ("succeeded" | "failed" | ' +
            '"partial") and, when it is not succeeded, a `lusor_status_note`: one plain sentence, ≤80 characters, ' +
            "saying what is missing. A fact not found stays a row with value null. Plain `status` is an ordinary " +
            "user-data column.",
        })),
        evidence: Type.Optional(Type.Object(
          {
            objective_evidence: Type.Optional(Type.String({
              description:
                "Concrete visual evidence from the current UI/conversation that supports completion",
            })),
            key_signals: Type.Optional(Type.Array(Type.String(), {
              description:
                "Key UI signals, memory facts, or prior observations that support the answer (non-empty string array)",
            })),
            no_change_needed: Type.Optional(Type.String({
              description:
                "Only after a done() check did not accept your result: when what you inspected shows the result already meets " +
                "the task's criterion as written (nothing more qualifies), what you inspected and what it showed.",
            })),
          },
          {
            description:
              'Completion evidence, REQUIRED: { "objective_evidence": "...", "key_signals": ["..."] } (optional "no_change_needed").',
            additionalProperties: false,
          },
        )),
        progress: ProgressField,
      });

  registerToolMU({
    name: "done",
    label: "Done",
    promptSnippet: doneIsOfficial ? TOOL_SNIPPETS.done_official : TOOL_SNIPPETS.done,
    description: doneIsOfficial
      ? "THE terminal call: complete the task by providing a structured `answer` that satisfies the " +
        "OUTPUT CONTRACT JSON Schema from the system prompt. Call it exactly once, when the work is " +
        "finished; if you are not done, keep working instead of calling this tool. " +
        "IMPORTANT: The progress field is required on this tool call, same as all other tools."
      : "THE terminal call: complete the task with the result as a list. Call it exactly once, " +
        "when the user's goal is fully met and the evidence supports every claim; if you are not " +
        "done, keep working instead of calling this tool. The result is a table of one `kind`: " +
        "lookup (facts asked → rows {field, value}), action (steps done → rows {step, result}) or " +
        "list (items → rows with the columns you name in `schema`, identifying column first). Every " +
        'row carries lusor_status ("succeeded" | "failed" | "partial"; a lusor_status_note gives a short ' +
        "reason; plain `status` stays free for user data). Rows ≥1, except a list with no matching items, " +
        "which sends rows: []. Give the table a short `title`. The user request is the source of truth: trim, filter, and " +
        "order rows to match exactly what was asked (counts like 'first 5' mean exactly that many " +
        "rows). Cells you banked in progress.list during the run are assembled into rows " +
        "server-side; you may omit already-banked rows (rows you provide win per-row on " +
        "conflict). A call without rows and without banked cells is rejected. " +
        "IMPORTANT: The progress field is required on this tool call, same as all other tools.",
    parameters: doneParameters,
    ...(doneIsOfficial ? {} : { prepareArguments: stripUnknownDoneEvidenceKeys }),
    async execute(_toolCallId, params, signal) {
      const progress = (params as { progress: ProgressFieldInput }).progress;
      await processProgressField(progress);
      if (await streamStillDown(signal)) {
        stopForStream();
        const stop = mobile.streamStop ?? STREAM_STOP;
        return { content: [{ type: "text" as const, text: stop.message }], details: { ok: false, reason: stop.code } };
      }

      function rejectDone(
        reason: string,
        isVerificationRejection: boolean,
      ) {
        if (isVerificationRejection) {
          doneState.falseCompleteCount++;
        }
        journal("mobile-use-tool-result", {
          tool: "done",
          details: { accepted: false, reason },
        });
        return {
          content: [{ type: "text" as const, text: reason }],
          details: { accepted: false, reason },
        };
      }

      const parsedEvidence = doneIsOfficial
        ? null
        : parseDoneEvidence((params as { evidence?: unknown }).evidence);
      if (!doneIsOfficial && !parsedEvidence) {
        return rejectDone(DONE_EVIDENCE_HINT, false);
      }

      const from = mobile.noProgressStop === null ? mobile.crawlHandle.takeResume() : null;
      if (from !== null) {
        return rejectDone(
          `Not finished: your last crawl call stopped INCOMPLETE and gave a resume point. Call crawl again with continueFrom="${from}" to map the rest of the list. If it cannot be resumed, call done again and say why in the summary (the rows you have are partial).`,
          false,
        );
      }

      if (mobile.typedTask && mobile.noProgressStop === null) {
        const refusal = typedTaskRefusal(mobile.typedTask.gate("done"), "done");
        if (refusal) return rejectDone(refusal, false);
      }

      if (doneIsOfficial) {
        const { answer, reasoning } = params as { answer: unknown; reasoning: string };
        if (!composesAnswer(mobile.judgeTask)) {
          const declared = schemaEnumValues(config.output_schema);
          if (declared.length > 0) readEvidence.note(declared.join(" "));
          const unsupported = [...unsupportedAnswerValues(answer, readEvidence), ...unsupportedTextValues("reasoning", reasoning, readEvidence)];
          if (unsupported.length > 0) {
            journalJudgeVerdict("lusor-judge-done-check", {
              judge: "done_unsupported_value",
              where: unsupported.map((u) => u.where),
              refused: false,
              log_only: true,
            });
          }
        }
        const finalSummary = reasoning;
        extractState.outputMode = "official";
        extractState.answer = answer;
        extractState.summary = finalSummary;
        doneState.completed = true;
        doneState.summary = finalSummary;
        markLedgerRunBoundary();

        journal("mobile-use-tool-result", {
          tool: "done",
          details: {
            accepted: true,
            output_mode: "official",
            answer,
            reasoning,
            summary: finalSummary,
          },
        });

        writeEvent(
          "done",
          {
            summary: finalSummary,
            answer,
            reasoning,
            iteration: mobile.iterations,
            tool_calls_count: mobile.toolCallsCount,
            output_mode: "official",
          },
          { stepIndex: mobile.iterations },
        );

        await resolveCompletedDone(finalSummary);

        return {
          content: [
            {
              type: "text",
              text: `Task completed.\n\nOutput delivered under the OUTPUT CONTRACT schema.\nReasoning: ${reasoning}`,
            },
          ],
          details: {
            accepted: true,
            output_mode: "official",
            answer,
            reasoning,
          },
          terminate: true,
        };
      }

      let { summary, schema: schemaSpec, rows, kind, title } = params as {
        summary: string;
        schema?: unknown[];
        rows?: unknown[];
        kind?: string;
        title?: string;
      };

      const evidence: DoneEvidence = parsedEvidence!;

      const schema = schemaKeys(schemaSpec);
      const modelRows = coerceModelRowsStatus(normalizeRows(rows));
      const ledgerRows = assembleLedgerRows();
      const keptLedgerRows = withoutJunkLedgerRows(ledgerRows, modelRows, readEvidence);
      let normalizedRows = keptLedgerRows.length > 0
        ? dropRepeatedLedgerRows(
          mergeLedgerAndModelRows(keptLedgerRows, modelRows),
          keptLedgerRows,
          modelRows,
          schema,
        )
        : modelRows;

      let answerSalvagedFrom: string | undefined;
      let deliveredSchema = schemaSpec;
      const schemaAsks = Array.isArray(schema) && schema.some((k) => k.trim() === "answer");
      if (!normalizedRows.some((r) => answerValue(r.answer))) {
        const stray = strayDoneAnswer(params as Record<string, unknown>);
        if (stray && (stray.labelled || schemaAsks || normalizedRows.length === 0)) {
          normalizedRows = [...normalizedRows, { answer: stray.value, lusor_status: stray.status ?? "succeeded" }];
          answerSalvagedFrom = stray.from;
          if (Array.isArray(schemaSpec) && !schemaAsks) deliveredSchema = [...schemaSpec, "answer"];
          console.info(`[mobile-use] done() answer taken from stray field "${stray.from}" session=${config.session_id}`);
        }
      }

      const emptyList = normalizedRows.length === 0 && Array.isArray(rows) && rows.length === 0
        && typeof kind === "string" && kind.trim().toLowerCase() === "list";
      if (normalizedRows.length === 0 && !emptyList) {
        const rowsNote = Array.isArray(rows) && rows.length > 0
          ? " (`rows` was present but no entry was a plain JSON object — each row must be an object keyed by column name)"
          : "";
        return rejectDone(
          `done() rejected: \`rows\` is missing or empty${rowsNote} — EVERY done() returns the result as a table of rows (≥1). Facts asked → kind "lookup", one row per fact ("what's the temperature?" → [{ "field": "Temperature", "value": ..., "lusor_status": "succeeded" }]); steps done → kind "action", one row per step ("open instagram" → [{ "step": "Open Instagram", "result": "Instagram feed showing", "lusor_status": "succeeded" }]); items found → kind "list", one row per item with the columns named in schema ("find 5 laptops" → exactly 5 rows). Only a list with no matching items may send rows: [] (with kind "list"). Every row carries a lusor_status column ("succeeded" | "failed" | "partial"); plain "status" is left free for user data. Expected shape: done({ summary, kind, title, schema?: ["<col1>", "<col2>"], rows: [{ "<col1>": <value>, "<col2>": <value>, "lusor_status": "succeeded" }, ...], evidence, progress }).\n\nIf the answer is already in your conversation context, re-call done NOW with \`rows\` filled in. Only go back to collecting evidence if you genuinely do not have the data yet.`,
          true,
        );
      }

      const nonFailedRows = normalizedRows.filter((r) => !isFailedRowStatus(r.lusor_status));
      const answerExpected = nonFailedRows.length > 0
        && (schemaAsks || nonFailedRows.some((r) => Object.hasOwn(r, "answer")));
      if (
        !emptyList
        && !mobile.missingAnswerRefused
        && answerExpected
        && !normalizedRows.some((r) => answerValue(r.answer))
        && typeof summary === "string"
        && summary.trim() !== ""
      ) {
        mobile.missingAnswerRefused = true;
        journalJudgeVerdict("lusor-judge-done-check", { judge: "done_missing_answer", refused: true });
        return rejectDone(
          'done() rejected: the requested `answer` column in `rows` is empty while `summary` has prose. Copy the answer from your summary into the `answer` column in `rows` (e.g. `rows: [{ "answer": "...", "lusor_status": "succeeded" }]`) and re-call `done()`.',
          false,
        );
      }

      const asksUser = config.deviceless && typeof summary === "string" && summary.includes("?");
      if (!asksUser && !mobile.taskActedOnDevice && !mobile.taskDelegated && mobile.noAttemptRefusals < 1 && reportsNoAttempt(summary, normalizedRows)) {
        mobile.noAttemptRefusals++;
        journalJudgeVerdict("lusor-judge-done-check", { judge: "done_no_attempt", refused: true });
        return rejectDone(NO_ATTEMPT_BOUNCE, false);
      }

      const deliveredProgress: unknown = progress;
      const unread = unreadCells(normalizedRows, readEvidence, { composed: composesAnswer(mobile.judgeTask) });
      if (unread.length > 0) {
        const hard = unread.filter((u) => !u.soft);
        journalJudgeVerdict("lusor-judge-done-check", {
          judge: "done_unread_value",
          columns: unread.map((u) => u.column),
          soft: hard.length === 0,
          refused: false,
          log_only: true,
        });
      }

      if (!composesAnswer(mobile.judgeTask)) {
        const unsupported = unsupportedValues(summary, evidence, normalizedRows, readEvidence);
        if (unsupported.length > 0) {
          journalJudgeVerdict("lusor-judge-done-check", {
            judge: "done_unsupported_value",
            where: unsupported.map((u) => u.where),
            refused: false,
            log_only: true,
          });
        }
      }

      const secretAsks = [summary, ...normalizedRows.flatMap((r) => Object.values(r))]
        .flatMap((v) => typeof v === "string" ? secretAskSentences(v) : []);
      if (secretAsks.length > 0) {
        journalJudgeVerdict("lusor-judge-done-check", { judge: "done_secret_ask", refused: !mobile.secretAskRefused });
        if (!mobile.secretAskRefused) {
          mobile.secretAskRefused = true;
          return rejectDone(`done() rejected: ${secretAskBounce(secretAsks)}`, false);
        }
        summary = `${withoutSecretAsks(summary)} ${SECURE_ASK_OFFER}`;
        normalizedRows = normalizedRows.map((r) =>
          Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" ? withoutSecretAsks(v) : v])));
      }

      const table = shapeResultTable(egress.project({ kind, title, summary, schema: deliveredSchema, rows: normalizedRows }));

      extractState.extractions = table.rows;
      extractState.schema = table.columns.map((c) => c.key);
      extractState.labels = table.columns.map((c) => c.label);
      extractState.kind = table.kind;
      extractState.tableTitle = table.title;
      extractState.summary = summary;
      extractState.outputMode = "unofficial";
      doneState.completed = true;
      doneState.summary = summary;
      markLedgerRunBoundary();

      journal("mobile-use-tool-result", {
        tool: "done",
        details: {
          accepted: true,
          summary,
          kind: table.kind,
          labels: extractState.labels,
          ...(table.title ? { table_title: table.title } : {}),
          schema: extractState.schema,
          rows: extractState.extractions,
          evidence,
          ...(answerSalvagedFrom ? { answer_salvaged_from: answerSalvagedFrom } : {}),
        },
      });

      writeEvent(
        "done",
        {
          summary,
          kind: table.kind,
          ...(table.title ? { title: table.title } : {}),
          columns: table.columns,
          schema: extractState.schema,
          rows: extractState.extractions,
          evidence,
          progress: deliveredProgress,
          iteration: mobile.iterations,
          tool_calls_count: mobile.toolCallsCount,
          extractions_count: extractState.extractions.length,
          ...(answerSalvagedFrom ? { answer_salvaged_from: answerSalvagedFrom } : {}),
        },
        { stepIndex: mobile.iterations },
      );

      await resolveCompletedDone(summary);

      return {
        content: [
          {
            type: "text",
            text: `Task completed.\n\nSummary: ${summary}\nRows: ${extractState.extractions.length}`,
          },
        ],
        details: {
          accepted: true,
          summary,
          kind: table.kind,
          schema: extractState.schema,
          rows: extractState.extractions,
          evidence,
          ...(answerSalvagedFrom ? { answer_salvaged_from: answerSalvagedFrom } : {}),
        },
        terminate: true,
      };
    },
  });
}
