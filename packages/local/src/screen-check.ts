import { judge, type JudgeImage, type JudgeUsageSink } from "./judge.js";
import { judgeSettings } from "./judge-config.js";

const FLAG_LABELS: Record<string, string> = {
  dialog_open: "dialog open",
  sign_in_wall: "sign-in wall",
  still_loading: "blank or loading",
};

interface ScreenCheckResult {
  probabilities: Record<string, number>;
  latencyMs: number;
  model: string;
  inputTokens: number | null;
}

export async function checkScreen(
  image: JudgeImage,
  logFields: Record<string, unknown>,
  mayDispatch: () => boolean,
  onUsage: JudgeUsageSink,
): Promise<ScreenCheckResult | null> {
  const { questions } = judgeSettings().checks.screenCheck;
  const verdict = await judge(
    "screen_check",
    questions,
    { screen: "Screenshot of a phone screen after the agent's last action." },
    { image, logFields, mayDispatch, onUsage },
  );
  if (!verdict) return null;
  const probabilities: Record<string, number> = {};
  for (const id of Object.keys(questions)) {
    const answer = verdict.answers[id];
    if (answer?.type === "bool") probabilities[id] = answer.probability;
  }
  return { probabilities, latencyMs: verdict.latencyMs, model: verdict.model, inputTokens: verdict.inputTokens };
}

export function screenCheckLine(
  stepIndex: number,
  tool: string,
  probabilities: Record<string, number>,
  threshold = judgeSettings().checks.screenCheck.flagAt,
): string | null {
  const flags = Object.entries(probabilities)
    .filter(([, p]) => p >= threshold)
    .map(([id, p]) => `${FLAG_LABELS[id] ?? id} ${p.toFixed(2)}`);
  return flags.length ? `screen check after step ${stepIndex} (${tool}): ${flags.join(", ")}` : null;
}
