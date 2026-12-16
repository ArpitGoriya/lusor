import { Type } from "typebox";

export function oneOf<const T extends string>(values: readonly T[], description: string) {
  return Type.Unsafe<T>({ type: "string", enum: [...values], description });
}

export const waitSeconds = Type.Optional(
  Type.Integer({
    minimum: 0,
    maximum: 600,
    description:
      "Seconds to wait for the result (default 60, at most 600). The task keeps running after the wait ends; check it again with its id.",
  }),
);

export const device = Type.Optional(
  Type.String({
    description:
      "The phone to use, an id from lusor_devices. Needed only when there are several phones. In local mode it is an adb serial or an iPhone's WebDriverAgent address.",
  }),
);

export const mode = Type.Optional(
  oneOf(
    ["local", "cloud"],
    "local drives a phone attached to this computer through the lusor CLI: an Android phone or emulator over adb, or an iPhone or iOS Simulator through its WebDriverAgent runner. cloud goes through the Lusor API. Left out, it is local when wda_url, a local- id or a device address is given, or when LUSOR_API_KEY is not set, and cloud otherwise.",
  ),
);

export const cloudOnlyMode = Type.Optional(oneOf(["local", "cloud"], "cloud only: this tool has no local mode."));

export const wdaUrl = Type.Optional(
  Type.String({ description: "Local mode: the address of an iPhone's or iOS Simulator's WebDriverAgent runner, such as http://127.0.0.1:8100." }),
);

export function taskId(tool: string) {
  return Type.Optional(
    Type.String({ description: `The id an earlier ${tool} call returned. Reads that task instead of starting a new one.` }),
  );
}

export function defined<T extends Record<string, unknown>>(fields: T): Partial<T> {
  const result: Partial<T> = { ...fields };
  for (const key in result) {
    if (result[key] === undefined) delete result[key];
  }
  return result;
}
