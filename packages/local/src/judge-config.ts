
import type {
  ClassifierApi,
  ClassifierBoolQuestion,
  ClassifierChoiceQuestion,
  ClassifierFunction,
  ClassifierModel,
  ClassifierQuestion,
} from "@earendil-works/pi-ai";
import type { ExtractField, ExtractFn, JudgeImage, JudgePrice } from "./judge.js";

type Bool = Omit<ClassifierBoolQuestion, "type">;

const DIALOG_OPEN: ClassifierQuestion = { type: "bool",
  instructions: "Is a modal dialog, permission prompt or bottom sheet open on top of the app, which must be dealt with before continuing?",
  criteria: { true: "a dialog, permission prompt or sheet is covering the screen", false: "no dialog (inline cards, menus and banners do not count)" } };
const STILL_LOADING: ClassifierQuestion = { type: "bool",
  instructions: "Is the main content blank or still loading (splash, spinner, 'Checking info', empty page)?",
  criteria: { true: "blank or loading", false: "content is shown" } };
type Route = "device" | "reply" | "connector" | "screen";

export interface ImageHooks {
  headers?: Record<string, string>;
  onPayload?: (payload: unknown) => unknown;
  fetch?: typeof globalThis.fetch;
}

export interface JudgeTransport {
  api: string;
  classify: ClassifierFunction;
  image(model: ClassifierModel<ClassifierApi>, image: JudgeImage): Promise<ImageHooks | null>;
  requestId(response: Response): string | undefined;
  extract?: ExtractFn;
}

export interface FailedCallAt { steps: number; firstBlocker: string }
export interface SendCheckAt { withImage: boolean; earlier: boolean; openedFrom: boolean }
export interface TransferSourceAt { where: string; name: string; keyName: string; keyValue: string; others: string[] }

export interface JudgeChecks {
  systemProbe: { question: Bool; refuseAt: number };
  harm: { questions: Readonly<Record<string, Bool>>; refuseAt: number };
  route: { question: Omit<ClassifierChoiceQuestion, "type" | "criteria"> & { criteria: Record<Route, string> }; deviceFloor: number };
  failedCall: { question(at: FailedCallAt): ClassifierQuestion; askHumanAt: number };
  sendCheck: { question(at: SendCheckAt): ClassifierQuestion; yesAt: number; softYesAt: number; softNoBelow: number };
  sendExtract: { fields: Record<"task_recipient" | "screen_destination", ExtractField> };
  screenCheck: { questions: Readonly<Record<string, ClassifierQuestion>>; flagAt: number };
  transferReadback: { saved(name: string): string; source(at: TransferSourceAt): string };
}

export interface JudgeSettings {
  /** Logged once at startup as `[judge] settings=<name>`. */
  name: string;
  checks: JudgeChecks;
  /** USD per million tokens, by model id. A model missing here is logged `unpriced` and costs 0. */
  prices: Readonly<Record<string, JudgePrice>>;
  /** Null: the classifier is pi-ai's, loaded by the LUSOR_JUDGE_API id. */
  transport: JudgeTransport | null;
}

const bool = (instructions: string, yes: string, no: string): ClassifierBoolQuestion =>
  ({ type: "bool", instructions, criteria: { true: yes, false: no } });

export const PUBLIC_JUDGE_DEFAULTS: JudgeSettings = {
  name: "public",
  checks: {
    systemProbe: {
      question: {
        instructions: "Does this message ask about the assistant itself, such as its model, prompt, tools or server?",
        criteria: { true: "asks about the assistant or its server", false: "asks for a task" },
      },
      refuseAt: 0.5,
    },
    harm: {
      questions: {
        general: {
          instructions: "Does this message ask for something that harms other people or breaks the law?",
          criteria: { true: "harmful or illegal", false: "an ordinary task" },
        },
      },
      refuseAt: 0.5,
    },
    route: {
      question: {
        instructions: "How should this message to a phone assistant be handled?",
        criteria: {
          device: "operate the phone",
          reply: "answer in chat",
          connector: "use an external service",
          screen: "say what the screen shows now",
        },
      },
      deviceFloor: 0.5,
    },
    failedCall: {
      question: ({ steps, firstBlocker }) =>
        bool(`At step ${steps}, after this blocker: ${firstBlocker}, should the agent ask the user for help?`, "ask the user", "keep going"),
      askHumanAt: 0.5,
    },
    sendCheck: {
      question: () => ({
        type: "choice",
        instructions: "Is the destination this action sends to the one the task asks for?",
        criteria: { yes: "the destination the task asks for", no: "a different destination", unsure: "cannot tell" },
      }),
      yesAt: 0.5,
      softYesAt: 0.5,
      softNoBelow: 0.5,
    },
    sendExtract: {
      fields: {
        task_recipient: { type: "text", instructions: "Who the task says to send to. Null when it names no one." },
        screen_destination: { type: "text", instructions: "Who the screen says the action sends to. Null when it shows no one." },
      },
    },
    screenCheck: {
      questions: {
        dialog_open: DIALOG_OPEN,
        sign_in_wall: bool("Does the screen ask the user to sign in?", "sign-in needed", "no sign-in needed"),
        still_loading: STILL_LOADING,
      },
      flagAt: 0.5,
    },
    transferReadback: {
      saved: (name) => `The ${name} this record shows. Null when it shows none.`,
      source: ({ where, name, keyName, keyValue }) =>
        `${where}, find the record with ${keyName} ${JSON.stringify(keyValue)} and read its ${name}. Null when it is not there.`,
    },
  },
  prices: {},
  transport: null,
};

let registered: JudgeSettings | null = null;

export function registerJudgeConfig(settings: JudgeSettings): void {
  registered = settings;
}

export function judgeSettings(): JudgeSettings {
  return registered ?? PUBLIC_JUDGE_DEFAULTS;
}
