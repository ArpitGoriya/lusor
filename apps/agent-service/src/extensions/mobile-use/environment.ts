import * as path from "path";
import { EGRESS_FAILED } from "@lusor/local/egress";
import type { InterruptionAnswers } from "@lusor/local/interact-core";
import { A11Y_ENGINE_KEY_CODES, A11Y_ENGINE_MOVE_HINT } from "../device-tools.js";
import { createIconCache, type IconCache } from "../../icon-naming.js";
import {
  asScrapeFormats, asScrapeSpec, isVideoFormat, turnVideoOptions, type ScrapeFormat, type ScrapeSpec,
} from "../../scrape.js";
import { asCrawlSpec, type CrawlSpec } from "@lusor/local/crawl";
import { videoCrawlMode, type VideoCrawlMode } from "../../crawl-pages.js";
import { parseReadMode, type ReadMode } from "@lusor/local/read-gate";
import { systemReadOf } from "./system-reads.js";
import type { AgentThreadContext, MobileUseConfig } from "./contracts.js";
import { parseBalanceCap } from "./costs.js";

interface MobileUseModelConfig {
  agent?: { model?: string; thinking?: string };
}

export function readModelConfig(): MobileUseModelConfig {
  try {
    const fs = require("node:fs");
    const { parse: parseToml } = require("smol-toml");
    const configPath =
      process.env.MOBILE_USE_CONFIG_PATH ??
      path.join(__dirname, "..", "..", "..", "config.toml");
    const raw = fs.readFileSync(configPath, "utf-8");
    return parseToml(raw) as MobileUseModelConfig;
  } catch {
    return {};
  }
}

let sharedIconCache: IconCache | null = null;
export const iconCache = (): IconCache => (sharedIconCache ??= createIconCache());
export function sessionReadMode(platform: string, raw: string | undefined, mechanical: boolean): ReadMode {
  if (platform !== "ios" && platform !== "android") return "tree";
  return parseReadMode(raw) ?? (mechanical ? "screen" : "hybrid");
}
export const frameTrackerOn = (): boolean => process.env.LUSOR_CRAWL_FRAME_TRACKER?.trim().toLowerCase() === "on";

export function readEnvironment(sessionEnv: Record<string, string | undefined>) {
  const popupAnswers: InterruptionAnswers = new Map();
  const logging: { scrubLog?: (value: unknown) => unknown } = {};
  const logArgs = (args: unknown[]): unknown[] => {
    const { scrubLog } = logging;
    if (!scrubLog) return args;
    try { return args.map((a) => scrubLog(a)); } catch { return [EGRESS_FAILED]; }
  };
  const console = {
    info: (...a: unknown[]) => globalThis.console.info(...logArgs(a)),
    warn: (...a: unknown[]) => globalThis.console.warn(...logArgs(a)),
    error: (...a: unknown[]) => globalThis.console.error(...logArgs(a)),
  };
  const env = (key: string): string | undefined =>
    sessionEnv[key] !== undefined ? sessionEnv[key] : process.env[key];
  const envFlagSession = (key: string): boolean => {
    const value = env(key);
    return value === "1" || value?.toLowerCase() === "true";
  };
  const interactCodeRun = env("MOBILE_USE_INTERACT_CODE") === "1";
  const interactDirectRun = env("MOBILE_USE_INTERACT_DIRECT") === "1";
  const modelFreeTurn = interactCodeRun || interactDirectRun;
  const interactUrlRun = env("MOBILE_USE_INTERACT_URL") === "1";
  const systemScrape = (() => {
    const raw = env("MOBILE_USE_SCRAPE");
    if (!raw) return null;
    try {
      return systemReadOf(JSON.parse(raw));
    } catch {
      return null;
    }
  })();
  const scrapeSpec: ScrapeSpec | null = (() => {
    const raw = env("MOBILE_USE_SCRAPE");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return systemScrape ? { url: String(parsed.url), formats: [] } : asScrapeSpec(parsed);
    } catch (error) {
      console.error(
        `[scrape] unusable MOBILE_USE_SCRAPE: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  })();
  const interactTurn: { formats: ScrapeFormat[]; video: Pick<ScrapeSpec, "maxSecondsPerVideo" | "captureCaptions"> } | null = (() => {
    const raw = env("MOBILE_USE_INTERACT_FORMATS");
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? { formats: asScrapeFormats(parsed), video: turnVideoOptions(parsed) } : { formats: [], video: {} };
    } catch {
      return { formats: [], video: {} };
    }
  })();
  const interactFormats = interactTurn?.formats ?? null;
  const videoCrawl: VideoCrawlMode | { error: string } | null = (() => {
    const raw = env("MOBILE_USE_SCRAPE");
    if (!raw) return null;
    try {
      return videoCrawlMode(JSON.parse(raw));
    } catch (error) {
      return { error: `this run's crawl could not be read: ${error instanceof Error ? error.message : String(error)}` };
    }
  })();
  const crawlSpec: CrawlSpec | { error: string } | null = (() => {
    const raw = env("MOBILE_USE_SCRAPE");
    if (!raw || videoCrawl !== null) return null;
    try {
      return asCrawlSpec(JSON.parse(raw));
    } catch (error) {
      return { error: `this run's crawl could not be read: ${error instanceof Error ? error.message : String(error)}` };
    }
  })();
  const aiBilled = crawlSpec !== null || (scrapeSpec !== null && !scrapeSpec.formats.some(isVideoFormat));
  let outputSchema: Record<string, unknown> | null = null;
  const outputSchemaFile = env("MOBILE_USE_OUTPUT_SCHEMA_FILE");
  if (outputSchemaFile && outputSchemaFile.length > 0) {
    try {
      const raw = require("node:fs").readFileSync(outputSchemaFile, "utf-8");
      const trimmed = typeof raw === "string" ? raw.trim() : "";
      if (trimmed.length > 0) {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          outputSchema = parsed as Record<string, unknown>;
          console.info(
            `[mobile-use] official output_schema loaded from ${outputSchemaFile} (${trimmed.length} bytes)`,
          );
        } else {
          console.warn(
            `[mobile-use] MOBILE_USE_OUTPUT_SCHEMA_FILE is not a JSON object — ignoring`,
          );
        }
      }
    } catch (e) {
      console.warn(
        `[mobile-use] failed to read MOBILE_USE_OUTPUT_SCHEMA_FILE (${outputSchemaFile}):`,
        e,
      );
    }
  }

  const agentContext = ((): AgentThreadContext | null => {
    const raw = env("MOBILE_USE_AGENT_CONTEXT");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as AgentThreadContext;
      return parsed && typeof parsed === "object" && typeof parsed.id === "string"
        ? parsed
        : null;
    } catch {
      console.warn("[mobile-use] invalid MOBILE_USE_AGENT_CONTEXT; ignoring");
      return null;
    }
  })();

  const config: MobileUseConfig = {
    device_api_url: (env("DEVICE_API_URL") ?? "http://localhost:3000").replace(/\/+$/, ""),
    device_id: env("MOBILE_USE_DEVICE_ID") ?? "",
    platform: env("MOBILE_USE_PLATFORM") === "ios" ? "ios" : "android",
    session_id: env("MOBILE_USE_SESSION_ID") ?? "",
    execution_id: env("MOBILE_USE_EXECUTION_ID") ?? "",
    recording_enabled: envFlagSession("MOBILE_USE_RECORDING_ENABLED"),
    deviceless: envFlagSession("MOBILE_USE_DEVICELESS"),
    recording_reserved_seconds: (() => {
      const value = Number.parseInt(env("MOBILE_USE_RECORDING_RESERVED_SECONDS") ?? "", 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    })(),
    recording_max_duration_secs: (() => {
      const value = Number.parseInt(env("MOBILE_USE_RECORDING_MAX_DURATION_SECS") ?? "", 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    })(),
    recording_resume_after_park: envFlagSession("MOBILE_USE_RECORDING_RESUME_AFTER_PARK"),
    park_recording_on_complete: envFlagSession("MOBILE_USE_PARK_RECORDING_ON_COMPLETE"),
    interact_turn: envFlagSession("MOBILE_USE_INTERACT_TURN"),
    control_url: env("MOBILE_USE_CONTROL_URL") ?? "http://localhost:8080",
    completion_awakeable_id: env("MOBILE_USE_AWAKEABLE_ID") ?? "",
    task: env("MOBILE_USE_TASK") ?? "",
    agent_context: agentContext,
    company_context: env("MOBILE_USE_COMPANY_CONTEXT") ?? "",
    orchestrator: envFlagSession("MOBILE_USE_DEVICELESS") && agentContext?.orchestrator === true,
    skills_applied: (() => {
      const raw = env("MOBILE_USE_SKILLS_APPLIED");
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return [];
        return parsed.flatMap((item) => {
          const ref = item as { slug?: unknown; title?: unknown };
          return typeof ref?.slug === "string" && typeof ref?.title === "string"
            ? [{ slug: ref.slug, title: ref.title }]
            : [];
        });
      } catch {
        return [];
      }
    })(),
    requested_effort: env("MOBILE_USE_REQUESTED_EFFORT")?.trim() ?? "",
    verify_work: env("MOBILE_USE_VERIFY_WORK")?.trim() === "1",
    customer_key_provider: env("MOBILE_USE_CUSTOMER_KEY_PROVIDER")?.trim() ?? "",
    output_schema: outputSchema,
    skills_dir: env("MOBILE_USE_SKILLS_DIR") || "",
    adb_post_delay_ms: parseInt(process.env.ADB_COMMAND_POST_DELAY_MS || "1000", 10),
    max_session_cost: (() => {
      const val = parseFloat(process.env.MAX_SESSION_COST ?? "1.0");
      return !isNaN(val) && val > 0 ? val : 1.0;
    })(),
    balance_cap_usd: parseBalanceCap(env("MOBILE_USE_BALANCE_CAP_USD")),
    frontier_balance_cap_usd: parseBalanceCap(env("MOBILE_USE_FRONTIER_BALANCE_CAP_USD")),
    byok_fee_balance_cap_usd: parseBalanceCap(env("MOBILE_USE_BYOK_FEE_BALANCE_CAP_USD")),
    credit_limit: env("MOBILE_USE_CREDIT_LIMIT") === "1",
    balance_cap_credits: parseBalanceCap(env("MOBILE_USE_BALANCE_CAP_CREDITS")),
    phone_pool_remaining_secs: parseBalanceCap(env("MOBILE_USE_PHONE_POOL_REMAINING_SECS")),
    phone_balance_cap_secs: parseBalanceCap(env("MOBILE_USE_PHONE_BALANCE_CAP_SECS")),
    video_pool_remaining_secs: parseBalanceCap(env("MOBILE_USE_VIDEO_POOL_REMAINING_SECS")),
    video_balance_cap_secs: parseBalanceCap(env("MOBILE_USE_VIDEO_BALANCE_CAP_SECS")),
    token_rate: env("MOBILE_USE_TOKEN_RATE") === "frontier" ? "frontier" : "standard",
    stealth_input: envFlagSession("MOBILE_USE_STEALTH_INPUT"),
    target_user_id: (() => {
      const raw = env("MOBILE_USE_TARGET_USER_ID");
      if (!raw) return null;
      const n = Number.parseInt(raw, 10);
      return Number.isFinite(n) ? n : null;
    })(),
    public_api_base: (process.env.LUSOR_PUBLIC_API_BASE ?? "").trim().replace(/\/+$/, ""),
    replay_capture: envFlagSession("REPLAY_CAPTURE"),
    device_privileged: envFlagSession("MOBILE_USE_DEVICE_PRIVILEGED"),
    device_shell: envFlagSession("MOBILE_USE_DEVICE_SHELL") || envFlagSession("MOBILE_USE_DEVICE_PRIVILEGED"),
    device_notifications: envFlagSession("MOBILE_USE_DEVICE_NOTIFICATIONS"),
    own_android: envFlagSession("MOBILE_USE_OWN_ANDROID"),
    device_a11y_engine: envFlagSession("MOBILE_USE_DEVICE_A11Y_ENGINE"),
    halt_on_interruption: envFlagSession("MOBILE_USE_HALT_ON_INTERRUPTION"),
    fresh_launch: envFlagSession("MOBILE_USE_FRESH_LAUNCH"),
    catalog_install_enabled: false,
    workspace_id: env("MOBILE_USE_WORKSPACE_ID") ?? "",
    api_base_url: env("LUSOR_API_BASE_URL") ?? "",
    internal_api_token: env("MOBILE_USE_INTERNAL_API_TOKEN") ?? "",
    vault_secret_ids: [],
    vault_enabled: false,
    request_secret_enabled: false,
    save_secret_enabled: false,
  };
  const a11yEngine = config.platform === "android" && config.device_a11y_engine;
  const a11yKeyRefusal = (keyCode: number): string | null => a11yEngine && !A11Y_ENGINE_KEY_CODES.has(keyCode)
    ? `key ${keyCode} is not supported on this phone: its accessibility engine sends only keycodes 3 (Home), 4 (Back), ` +
      `66 (Enter or Search), 67 (Backspace) and 187 (Recent); nothing was sent. ${A11Y_ENGINE_MOVE_HINT}`
    : null;
  if (config.target_user_id !== null) {
    console.info(`[mobile-use] target_user_id=${config.target_user_id} — ADB commands that accept --user will be auto-prefixed`);
  }
  return {
    env, config, console, scrapeSpec, modelFreeTurn, envFlagSession, crawlSpec, videoCrawl,
    systemScrape, interactTurn, interactCodeRun, a11yEngine, a11yKeyRefusal, interactDirectRun,
    interactUrlRun, interactFormats, aiBilled, popupAnswers,
    logging,
  };
}
