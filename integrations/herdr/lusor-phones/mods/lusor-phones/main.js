import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { exec, run, theme, shared, setShared, checking, appHome, layout, window as herdrWindow } from "herdr";
import {
  API_KEYS_URL, DEFAULT_WDA_URL, FIND_ADB, NODE_IN_LOGIN_SHELL, PHONES_URL, SELECTED,
  androidPhones, cloudPhone, commandArgv, iphone, label, lastJson, wdaUrl,
} from "./phones.js";

const ICONS = "mods/lusor-phones/icons";
const LOCAL_MS = 4000;
const CLOUD_MS = 60_000;
const ACTIONS = [
  { verb: "run", label: "Run", tip: "npx lusor-ai run: the agent does the task on this phone" },
  { verb: "scrape", label: "Scrape", tip: "npx lusor-ai scrape: read one app:// screen as markdown" },
  { verb: "crawl", label: "Crawl", tip: "npx lusor-ai crawl: read a screen and the pages its rows open" },
  { verb: "browser", label: "Browser", tip: "npx lusor-ai browser: the address of Chrome on the phone, for Playwright", only: "android" },
];

async function lusor(args, timeout) {
  const script = `${appHome()}/mods/lusor-phones/lusor.mjs`;
  const done = await exec("sh", ["-c", NODE_IN_LOGIN_SHELL, "sh", script, ...args], { timeout })
    .catch((error) => ({ stdout: "", stderr: String(error?.message ?? error) }));
  return lastJson(done.stdout)
    ?? { ok: false, error: done.stderr.trim().split("\n").pop() || "Node didn't answer. Lusor Phones needs Node 22 or later." };
}

function hasBlock(node, mod) {
  return node?.content?.mod === mod || (node?.children ?? []).some((child) => hasBlock(child, mod));
}

const loopbackKey = (url) => url.replace("//localhost:", "//127.0.0.1:");

export default class LusorPhones extends View {
  init(_props, cx) {
    this.local = [];
    this.cloud = [];
    this.localLoaded = false;
    this.cloudState = "loading";
    this.cloudError = null;
    this.adb = null;
    this.adbMissing = false;
    this.wda = null;
    this.record = true;
    this.note = null;
    this.input = InputState.new({ placeholder: "A task, or an app:// address" });
    this.input.on("change", (_e, cx) => {
      if (!this.note) return;
      this.note = null;
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => this.launch("run", cx));
    if (checking()) return;
    cx.timer.after(0, (cx) => {
      this.scanCloud(cx);
      this.scanLocal(cx);
    });
    cx.timer.every(LOCAL_MS, (cx) => {
      if (herdrWindow()?.visible !== false) this.scanLocal(cx);
    });
    cx.timer.every(CLOUD_MS, (cx) => {
      if (herdrWindow()?.visible !== false) this.scanCloud(cx);
    });
  }

  scanLocal(cx) {
    if (this.scanningLocal) return;
    this.scanningLocal = true;
    cx.spawn(async (cx) => {
      const [android, iphones] = await Promise.all([this.androids(), this.iphones()]);
      this.local = [...android, ...iphones];
      this.localLoaded = true;
      this.scanningLocal = false;
      this.sync();
      cx.notify();
    });
  }

  async androids() {
    if (!this.adb) {
      const found = await exec("sh", ["-c", FIND_ADB], { timeout: 10_000 }).catch(() => null);
      this.adb = found?.code === 0 ? found.stdout.trim().split("\n")[0] : null;
      this.adbMissing = !this.adb;
      if (!this.adb) return [];
    }
    const listed = await exec(this.adb, ["devices", "-l"], { timeout: 10_000 }).catch(() => null);
    if (listed?.code !== 0) {
      this.adb = null;
      return [];
    }
    return androidPhones(listed.stdout, this.adb);
  }

  async iphones() {
    const urls = [...new Map([wdaUrl(this.wda), DEFAULT_WDA_URL].filter(Boolean).map((url) => [loopbackKey(url), url])).values()];
    const found = await Promise.all(urls.map(async (url) => {
      const probe = await exec("curl", ["-sS", "-m", "2", "-H", "Accept: application/json", `${url}/status`], { timeout: 5_000 })
        .catch(() => null);
      if (probe?.code !== 0) return null;
      try {
        return iphone(url, JSON.parse(probe.stdout));
      } catch {
        return null;
      }
    }));
    return found.filter(Boolean);
  }

  scanCloud(cx) {
    if (this.scanningCloud) return;
    this.scanningCloud = true;
    cx.notify();
    cx.spawn(async (cx) => {
      const reply = await lusor(["devices"], 40_000);
      this.scanningCloud = false;
      if (reply.ok) {
        this.cloudState = reply.cloud;
        this.cloud = reply.devices.map(cloudPhone);
        this.cloudError = null;
        const wda = reply.env?.wdaUrl ?? null;
        if (wda !== this.wda) {
          this.wda = wda;
          this.scanLocal(cx);
        }
      } else {
        this.cloudState = "error";
        this.cloudError = reply.error;
      }
      this.sync();
      cx.notify();
    });
  }

  sync() {
    const picked = shared(SELECTED);
    if (!picked) return;
    const cloudKnown = this.cloudState === "ok" || this.cloudState === "no_key";
    const source = picked.route === "cloud" ? (cloudKnown ? this.cloud : null) : this.localLoaded ? this.local : null;
    if (!source) return;
    const fresh = source.find((p) => p.key === picked.key) ?? null;
    if (JSON.stringify(fresh) !== JSON.stringify(picked)) setShared(SELECTED, fresh);
  }

  launch(verb, cx) {
    const phone = shared(SELECTED);
    if (!phone) return;
    const built = commandArgv(verb, phone, this.input.value(), this.record);
    if (built.error) {
      this.note = built.error;
      cx.notify();
      return;
    }
    this.note = null;
    run("tab.new", { name: `Lusor ${verb}`, argv: built.argv });
    cx.notify();
  }

  button(t, id, text, { primary = false, tip, onClick }) {
    return h_flex().id(id).h(28).px(10).flex_none().items_center().rounded(6).cursor_pointer().text_size(12)
      .when(primary, (el) => el.bg(t.solid).text_color(t.solid_foreground).hover((s) => s.opacity(0.9)))
      .when(!primary, (el) => el.border(1).border_color(t.border).bg(t.background).text_color(t.foreground).hover((s) => s.bg(t.hover)))
      .when(tip, (el) => el.tooltip(tip))
      .on_click((_e, cx) => onClick(cx))
      .child(text);
  }

  link(t, id, text, url) {
    return h_flex().id(id).gap(4).items_center().cursor_pointer().text_size(12).text_color(t.muted)
      .hover((s) => s.text_color(t.foreground))
      .on_click((_e, cx) => cx.open_url(url))
      .child(text)
      .child(svg(`${ICONS}/external.svg`).size(11).flex_none());
  }

  badge(t, phone) {
    const color = phone.ready ? t.ansi2 : phone.state === "Offline" ? t.dim : t.blocked;
    return h_flex().flex_none().gap(5).items_center().text_size(11).text_color(phone.ready ? t.muted : color)
      .child(div().w(7).h(7).rounded(4).bg(color))
      .child(phone.state);
  }

  row(t, phone, pickedKey) {
    const picked = phone.key === pickedKey;
    return h_flex().id(`phone-${phone.key}`).px(8).py(6).gap(10).items_start().rounded(6).cursor_pointer()
      .when(picked, (el) => el.bg(t.selected))
      .when(!picked, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => {
        setShared(SELECTED, phone);
        this.note = null;
        cx.notify();
      })
      .child(svg(`${ICONS}/${phone.route === "cloud" ? "cloud" : "phone"}.svg`).size(15).mt(1).flex_none().text_color(t.muted))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(13).text_color(t.foreground).child(phone.name))
        .child(div().truncate().text_size(11).text_color(t.dim).child(`${label(phone)} · ${phone.detail}`)))
      .child(this.badge(t, phone));
  }

  notes(t, lines) {
    return v_flex().px(8).gap(6).children(lines.map((line) => div().text_size(12).text_color(t.dim).whitespace_normal().child(line)));
  }

  localEmpty(t) {
    if (!this.localLoaded) return this.notes(t, ["Looking for phones on this computer…"]);
    return this.notes(t, [
      "No phone on this computer yet.",
      "Android: connect it over USB, pair it over Wi-Fi with adb connect or Wireless debugging, or start an Android emulator.",
      "iPhone: start the Lusor runner on the iPhone or in the iOS Simulator. Over USB, forward it with iproxy 8100 8100. Through an isolated tunnel, set LUSOR_WDA_URL to the tunnel address.",
      ...(this.adbMissing ? ["adb isn't installed here. Android phones need Android platform-tools."] : []),
    ]);
  }

  cloudEmpty(t) {
    if (this.cloudState === "loading") return this.notes(t, ["Looking for your Lusor Cloud phones…"]);
    if (this.cloudState === "error") {
      return v_flex().gap(8)
        .child(this.notes(t, [this.cloudError ?? "Lusor Cloud didn't answer."]))
        .child(h_flex().px(8)
          .child(this.button(t, "get-key", "Get an API key", { onClick: (cx) => cx.open_url(API_KEYS_URL) })));
    }
    if (this.cloudState === "no_key") {
      return v_flex().gap(8)
        .child(this.notes(t, ["Set LUSOR_API_KEY in your shell to list your Lusor Cloud Phones and the phones you paired in the Lusor app."]))
        .child(h_flex().px(8).gap(8).flex_wrap()
          .child(this.button(t, "get-key", "Get an API key", { onClick: (cx) => cx.open_url(API_KEYS_URL) }))
          .child(this.button(t, "add-cloud", "Add a Lusor Cloud Phone", { onClick: (cx) => cx.open_url(PHONES_URL) })));
    }
    return v_flex().gap(8)
      .child(this.notes(t, ["No phones in your Lusor workspace yet."]))
      .child(h_flex().px(8)
        .child(this.button(t, "add-cloud", "Add a Lusor Cloud Phone", { onClick: (cx) => cx.open_url(PHONES_URL) })));
  }

  section(t, title, phones, empty, pickedKey) {
    return v_flex().gap(4)
      .child(div().px(8).text_size(11).text_color(t.dim).child(title))
      .children(phones.length ? phones.map((phone) => this.row(t, phone, pickedKey)) : [empty]);
  }

  actions(t, phone) {
    return v_flex().gap(8).p(10).rounded(8).border(1).border_color(t.border).bg(t.surface)
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child(phone.name))
        .child(this.badge(t, phone)))
      .when(!phone.ready, (el) => el.child(div().text_size(12).text_color(t.dim).whitespace_normal()
        .child("This phone can take tasks once it shows as ready.")))
      .when(phone.ready, (el) => el.child(this.controls(t, phone)))
      .when(this.note, (el) => el.child(div().text_size(12).text_color(t.blocked).whitespace_normal().child(this.note)));
  }

  controls(t, phone) {
    const screenShown = hasBlock(layout(), "lusor-phones-screen");
    const local = phone.route !== "cloud";
    return v_flex().gap(8)
      .child(Input.new(this.input).h(32).px(10).rounded(6).border_1().border_color(t.input).bg(t.background).text_size(12.5).text_color(t.foreground))
      .child(h_flex().gap(6).flex_wrap()
        .children(ACTIONS.filter((a) => !a.only || a.only === phone.platform).map((a, i) =>
          this.button(t, `action-${a.verb}`, a.label, { primary: i === 0, tip: a.tip, onClick: (cx) => this.launch(a.verb, cx) }))))
      .child(h_flex().gap(10).items_center()
        .when(local, (el) => el.child(h_flex().id("record").gap(6).items_center().cursor_pointer().text_size(12).text_color(t.muted)
          .tooltip("--record saves recording.mp4 and steps.json under ./lusor-artifacts; nothing is uploaded")
          .on_click((_e, cx) => {
            this.record = !this.record;
            cx.notify();
          })
          .child(h_flex().w(14).h(14).items_center().justify_center().rounded(4).border(1).border_color(t.input)
            .when(this.record, (box) => box.bg(t.solid).border_color(t.solid)
              .child(svg(`${ICONS}/check.svg`).size(10).text_color(t.solid_foreground))))
          .child("Record video")))
        .when(!local, (el) => el.child(div().text_size(12).text_color(t.dim).child("Runs on Lusor Cloud with your API key")))
        .child(div().flex_1())
        .when(!screenShown, (el) => el.child(this.button(t, "open-screen", "Screen", {
          tip: "Open the phone's screen beside this panel",
          onClick: () => run("pane.split", { direction: "right", mod: "lusor-phones-screen" }),
        }))));
  }

  render() {
    const t = theme();
    const picked = shared(SELECTED);
    const busy = this.scanningLocal || this.scanningCloud;
    return v_flex().id("lusor-phones").size_full().p(12).gap(10).text_color(t.foreground)
      .child(h_flex().h(24).gap(8).items_center()
        .child(svg(`${ICONS}/lusor.svg`).size(14).flex_none().text_color(t.foreground))
        .child(div().flex_1().text_size(13).font_semibold().child("Lusor Phones"))
        .child(h_flex().id("refresh").size(24).flex_none().items_center().justify_center().rounded(6).cursor_pointer()
          .text_color(t.muted).tooltip("Look for phones again")
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => {
            this.scanLocal(cx);
            this.scanCloud(cx);
          })
          .child(svg(`${ICONS}/refresh.svg`).size(14).when(busy, (icon) => icon.spin(900)))))
      .child(v_flex().id("lusor-phones-list").flex_1().min_h(0).overflow_y_scrollbar().gap(14)
        .child(this.section(t, "This computer", this.local, this.localEmpty(t), picked?.key))
        .child(this.section(t, "Lusor Cloud", this.cloud, this.cloudEmpty(t), picked?.key)))
      .when(picked, (el) => el.child(this.actions(t, picked)))
      .child(h_flex().px(2).child(this.link(t, "footer-add-cloud", "Add a Lusor Cloud Phone", PHONES_URL)));
  }
}
