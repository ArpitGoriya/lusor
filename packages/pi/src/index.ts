import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerAccount } from "./account.ts";
import { registerAppData } from "./app-data.ts";
import { registerPhones } from "./phones.ts";
import { isInRex, isRexAutoEnabled, resolveRexphoneBin, setRexAutoEnabled, toggleRexAuto } from "./rex.ts";

const REX_COMMAND_OPTIONS = [
  { value: "on", label: "on", description: "Automatically open or reuse a Rex phone pane during Lusor tasks" },
  { value: "off", label: "off", description: "Stop automatically opening Rex phone panes" },
  { value: "status", label: "status", description: "Show Rex phone pane auto-watch status" },
];

function formatRexStatusLine(): string {
  const enabled = isRexAutoEnabled();
  const inRex = isInRex();
  const bin = resolveRexphoneBin();
  const details = [
    inRex ? "in Rex" : "outside Rex",
    bin ? `rexphone: ${bin}` : "rexphone not found",
  ];
  return `Lusor Rex auto-pane: ${enabled ? "on" : "off"} (${details.join(", ")})`;
}

export default function lusorPhoneUse(pi: ExtensionAPI): void {
  registerPhones(pi);
  registerAppData(pi);
  registerAccount(pi);

  pi.registerCommand("lusor-rex", {
    description: "Toggle automatic Rex phone panes for Lusor tasks (/lusor-rex [on|off|status])",
    getArgumentCompletions: (prefix) => {
      const trimmed = prefix.trim().toLowerCase();
      return REX_COMMAND_OPTIONS.filter((option) => option.value.startsWith(trimmed));
    },
    handler: async (args, ctx) => {
      const action = args.trim().toLowerCase();
      if (action === "") {
        toggleRexAuto();
      } else if (action === "on") {
        setRexAutoEnabled(true);
      } else if (action === "off") {
        setRexAutoEnabled(false);
      } else if (action !== "status") {
        ctx.ui.notify("Usage: /lusor-rex [on|off|status]", "warning");
        return;
      }
      ctx.ui.notify(formatRexStatusLine(), "info");
    },
  });
}
