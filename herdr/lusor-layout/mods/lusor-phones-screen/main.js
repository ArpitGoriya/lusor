import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, appHome, shared, props, layout, checking, settings, window as herdrWindow } from "herdr";
import net from "net";
import { writeFile } from "fs/promises";
import {
  PHONES_URL, SELECTED, clamp, cloudActions, lusor, oriented, pngSize, screenSize, sendLocal,
  startStream, unsupported, usable,
} from "./device.js";

const RING = 12;
const RELOAD_MS = 200;
const FRAME_MS = 33;
const FRAME_MAX_BYTES = 32 * 1024 * 1024;
const PORT_BASE = 47100;
const PORT_SPAN = 800;
const TYPE_PAUSE_MS = 400;
const WHEEL_PAUSE_MS = 180;
const TAP_SLOP = 0.02;
const LONG_PRESS_MS = 500;
const LINE = 20;
const HEADER = 40;
const TOOL = 26;
const HINT = 18;
const BEZEL = 8;
const PAD = 12;
const ICONS = "mods/lusor-phones-screen/icons";
const NAMED_KEYS = {
  enter: "Enter", backspace: "Backspace", tab: "Tab", escape: "Escape",
  up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight",
};
const LINKS = { usb: "USB", wifi: "Wi-Fi", emulator: "Emulator", simulator: "Simulator", cloud: "Lusor Cloud Phone", paired: "Paired phone" };

const views = (globalThis.__lusorPhonesScreens ??= new Set());
const secret = (globalThis.__lusorPhonesSecret ??= Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join(""));
const frameFiles = (view) => Array.from({ length: RING }, (_, i) => `mods/lusor-phones-frames/${view}-${i}.png`);
const sleep = (cx, ms) => new Promise((resolve) => cx.timer.after(ms, () => resolve()));
function tagAppUrl(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.hostname !== "app.lusor.ai") return raw;
  url.searchParams.set("utm_source", "herdr");
  url.searchParams.set("utm_medium", "gallery");
  url.searchParams.set("utm_campaign", "lusor-phones");
  return url.href;
}

function claimView() {
  for (let i = 1; ; i++) {
    if (!views.has(`pane-${i}`)) {
      views.add(`pane-${i}`);
      return `pane-${i}`;
    }
  }
}

function findNode(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash;
}

const ports = (phoneKey) => [0, 1, 2, 3].map((n) => PORT_BASE + ((fnv1a(phoneKey) + n * 197) % PORT_SPAN));

function fraction(e) {
  const p = e.local_position;
  const b = e.bounds;
  return p && b?.width && b?.height ? { x: clamp(p.x / b.width, 0, 1), y: clamp(p.y / b.height, 0, 1) } : null;
}

export default class LusorPhonesScreen extends View {
  init(_props, cx) {
    this.view = props()?.view === "panel" ? "panel" : claimView();
    this.frames = frameFiles(this.view);
    this.stack = this.frames.map((_, i) => i);
    this.next = 0;
    this.frame = null;
    this.aspect = 9 / 19.5;
    this.area = { width: 380, height: 640 };
    this.phase = { kind: "none" };
    this.hint = null;
    this.shown = null;
    this.socket = null;
    this.geometry = null;
    this.cloud = null;
    this.busy = false;
    this.queue = [];
    this.draining = false;
    this.press = null;
    this.typed = "";
    this.typeRound = 0;
    this.wheel = null;
    this.wheelRound = 0;
    this.gen = 0;
    this.closed = false;
    this.focus = cx.focus_handle();
    if (checking()) return;
    cx.spawn((cx) => this.run(cx));
    cx.spawn((cx) => this.watch(cx));
  }

  async close() {
    this.closed = true;
    if (this.view !== "panel") views.delete(this.view);
    this.socket?.close();
  }

  selected() {
    const phone = shared(SELECTED);
    return usable(phone) ? phone : null;
  }

  hidden() {
    if (herdrWindow()?.visible === false) return true;
    if (this.view !== "panel") return false;
    const root = layout();
    const column = findNode(root, "phones");
    const block = findNode(root, "phones-screen");
    return !column || column.hidden === true || !block || block.hidden === true;
  }

  wanted(phone) {
    return !this.closed && !this.hidden() && this.selected()?.key === phone.key;
  }

  live() {
    return !!this.shown && this.phase.kind === "live" && !!this.frame && this.selected()?.key === this.shown.key;
  }

  current(gen, phone) {
    return !this.closed && this.gen === gen && this.shown?.key === phone.key && this.selected()?.key === phone.key && !!this.frame;
  }

  set(phase, cx) {
    if (JSON.stringify(phase) === JSON.stringify(this.phase)) return;
    this.phase = phase;
    cx.notify();
  }

  async watch(cx) {
    while (!this.closed) {
      await sleep(cx, 400);
      if (this.socket && this.shown && !this.wanted(this.shown)) this.socket.close();
    }
  }

  async run(cx) {
    while (!this.closed) {
      const phone = this.selected();
      if (!phone || this.hidden()) {
        if (!phone) this.show(null, { kind: "none" }, cx);
        await sleep(cx, 500);
        continue;
      }
      try {
        if (phone.route === "cloud") await this.cloudSession(phone, cx);
        else await this.localSession(phone, cx);
      } catch (error) {
        if (this.closed) return;
        this.socket?.close();
        this.socket = null;
        if (this.selected()?.key === phone.key) {
          this.set({ kind: "error", message: String(error?.message ?? error) }, cx);
          await sleep(cx, 4000);
        }
      }
    }
  }

  show(phone, phase, cx) {
    if (this.shown?.key !== phone?.key) {
      this.gen++;
      this.stack = [];
      this.press = null;
      this.wheel = null;
      this.typeRound++;
      this.wheelRound++;
      this.cloud = null;
      this.shown = phone;
      this.geometry = null;
      this.frame = null;
      this.hint = null;
      this.queue = [];
      this.typed = "";
    }
    this.set(phase, cx);
  }

  async localSession(phone, cx) {
    this.show(phone, this.phase.kind === "live" && this.shown?.key === phone.key ? this.phase : { kind: "starting" }, cx);
    const gen = this.gen;
    if (!phone.ready) {
      this.set({ kind: "waiting" }, cx);
      await sleep(cx, 1000);
      return;
    }
    const stream = await this.connect(phone, cx);
    if (!stream) return;
    const frames = await this.read(phone, stream, gen, cx);
    if (!frames && this.wanted(phone)) {
      this.set({ kind: "error", message: `${phone.name}'s screen didn't come through. Check that it's unlocked and still connected.` }, cx);
      await sleep(cx, 3000);
    }
  }

  async connect(phone, cx) {
    const key = `${secret}.${phone.key}`;
    for (const port of ports(phone.key)) {
      let socket = await net.connect("127.0.0.1", port).catch(() => null);
      if (!socket) {
        await startStream(phone, key, port);
        for (let i = 0; i < 40 && !socket; i++) {
          await sleep(cx, 250);
          if (!this.wanted(phone)) return null;
          socket = await net.connect("127.0.0.1", port).catch(() => null);
        }
        if (!socket) throw new Error("The screen stream didn't start. Lusor Phones needs Node 22 or later in your shell.");
      }
      const greeted = await this.greet(socket, key, cx);
      if (greeted) return greeted;
      socket.close();
    }
    throw new Error("Every port the screen stream can use is taken.");
  }

  async greet(socket, key, cx) {
    let answered = false;
    cx.timer.after(3000, () => {
      if (!answered) socket.close();
    });
    await socket.write(`LUSOR-FRAMES ${key}\n`);
    let reply = new Uint8Array(0);
    for (;;) {
      const chunk = await socket.read(1 << 16).catch(() => null);
      if (chunk == null) return null;
      const joined = new Uint8Array(reply.length + chunk.length);
      joined.set(reply);
      joined.set(chunk, reply.length);
      reply = joined;
      const end = reply.indexOf(10);
      if (end < 0) {
        if (reply.length > 16) return null;
        continue;
      }
      answered = true;
      const word = String.fromCharCode(...reply.subarray(0, end));
      return word === "OK" ? { socket, rest: reply.slice(end + 1) } : null;
    }
  }

  async read(phone, { socket, rest }, gen, cx) {
    this.socket = socket;
    let buf = new Uint8Array(Math.max(1 << 20, rest.length * 2));
    buf.set(rest);
    let len = rest.length;
    let due = 0;
    let frames = 0;
    for (let chunk = new Uint8Array(0); ; ) {
      if (len + chunk.length > buf.length) {
        const grown = new Uint8Array((len + chunk.length) * 2);
        grown.set(buf.subarray(0, len));
        buf = grown;
      }
      buf.set(chunk, len);
      len += chunk.length;
      while (len >= 4) {
        const size = ((buf[0] << 24) | (buf[1] << 16) | (buf[2] << 8) | buf[3]) >>> 0;
        if (size > FRAME_MAX_BYTES) {
          len = 0;
          socket.close();
          break;
        }
        if (len < 4 + size) break;
        const now = Date.now();
        if (now >= due) {
          due = Math.max(due, now - FRAME_MS) + FRAME_MS;
          const png = buf.slice(4, 4 + size);
          const dims = pngSize(png);
          if (dims && this.gen === gen && this.wanted(phone)) {
            frames++;
            await this.place(png, dims, gen, cx);
          }
        }
        buf.copyWithin(0, 4 + size, len);
        len -= 4 + size;
      }
      chunk = await socket.read(1 << 16).catch(() => null);
      if (chunk == null || this.gen !== gen || !this.wanted(phone)) break;
    }
    socket.close();
    if (this.socket === socket) this.socket = null;
    return frames;
  }

  async place(png, dims, gen, cx) {
    if (this.closed || this.gen !== gen || this.selected()?.key !== this.shown?.key) return;
    const slot = this.next;
    this.next = (slot + 1) % RING;
    await writeFile(`${appHome()}/${this.frames[slot]}`, png);
    if (this.closed || this.gen !== gen || this.selected()?.key !== this.shown?.key) return;
    this.reveal(slot, dims, gen, cx);
  }

  reveal(slot, dims, gen, cx) {
    cx.timer.after(RELOAD_MS, (cx) => {
      if (this.closed || this.gen !== gen || this.selected()?.key !== this.shown?.key) return;
      this.frame = dims;
      this.aspect = dims.width / dims.height;
      this.stack = [...this.stack.filter((i) => i !== slot), slot];
      if (this.phase.kind !== "live") this.phase = { kind: "live" };
      cx.notify();
    });
  }

  async cloudSession(phone, cx) {
    this.show(phone, this.cloud?.phone.key === phone.key ? this.phase : { kind: "starting" }, cx);
    if (!phone.ready) {
      this.set({ kind: "waiting" }, cx);
      await sleep(cx, 1000);
      return;
    }
    if (!this.cloud) {
      this.cloud = { phone, task: null, screen: null, liveViewUrl: null };
      await this.turn([{ type: "state" }, { type: "screenshot" }], cx);
    }
    await sleep(cx, 500);
  }

  async turn(actions, cx) {
    const cloud = this.cloud;
    const gen = this.gen;
    if (!cloud || this.closed || this.selected()?.key !== cloud.phone.key) return;
    while (this.busy && !this.closed && this.cloud === cloud && this.gen === gen && this.selected()?.key === cloud.phone.key) await sleep(cx, 200);
    if (this.closed || this.cloud !== cloud || this.gen !== gen || this.selected()?.key !== cloud.phone.key) return;
    this.busy = true;
    cx.notify();
    const slot = this.next;
    this.next = (slot + 1) % RING;
    const reply = await lusor(["turn", cloud.phone.id, cloud.task ?? "-", JSON.stringify(actions), `${appHome()}/${this.frames[slot]}`], 120_000);
    this.busy = false;
    if (this.closed || this.cloud !== cloud || this.gen !== gen || this.selected()?.key !== cloud.phone.key) return;
    if (reply.task) cloud.task = reply.task;
    if (reply.liveViewUrl) cloud.liveViewUrl = reply.liveViewUrl;
    if (reply.screen) cloud.screen = reply.screen;
    if (!reply.ok) {
      if (this.frame) this.hint = reply.error;
      else this.phase = { kind: "error", message: reply.error };
    } else if (reply.image) {
      this.hint = null;
      this.reveal(slot, reply.image, gen, cx);
    }
    cx.notify();
  }

  async geometryFor(phone, gen) {
    if (phone.route === "cloud") return this.cloud?.screen ?? this.frame;
    if (this.geometry) return this.geometry;
    const size = await screenSize(phone);
    if (this.gen === gen) this.geometry = size;
    return size;
  }

  async deliver({ g, gen, phone }, cx) {
    if (!this.current(gen, phone)) return;
    const problem = unsupported(phone, g);
    if (problem) throw new Error(problem);
    const frame = this.frame;
    const geometry = await this.geometryFor(phone, gen);
    if (!this.current(gen, phone)) return;
    const size = oriented(geometry, frame);
    if (!size) throw new Error("The phone's screen size isn't known yet.");
    const at = (p) => ({ x: Math.round(p.x * (size.width - 1)), y: Math.round(p.y * (size.height - 1)) });
    const device = g.kind === "tap" ? { kind: "tap", long: g.long, ...at(g.p) }
      : g.kind === "swipe" ? (({ x: x1, y: y1 }, { x: x2, y: y2 }) => ({ kind: "swipe", x1, y1, x2, y2, ms: g.ms }))(at(g.from), at(g.to))
      : g;
    if (phone.route === "cloud") await this.turn([...cloudActions(device), { type: "wait", ms: 600 }, { type: "screenshot" }], cx);
    else await sendLocal(phone, device);
  }

  send(g, cx) {
    if (!this.live()) return;
    if (this.queue.length >= 4) {
      this.hint = "The phone is still catching up.";
      cx.notify();
      return;
    }
    this.queue.push({ g, gen: this.gen, phone: this.shown });
    if (this.draining) return;
    this.draining = true;
    cx.spawn(async (cx) => {
      while (this.queue.length) {
        const next = this.queue.shift();
        if (next.gen !== this.gen || this.shown?.key !== next.phone.key || this.selected()?.key !== next.phone.key) continue;
        try {
          await this.deliver(next, cx);
          if (this.gen === next.gen && this.shown?.route !== "cloud") this.hint = null;
        } catch (error) {
          if (this.gen === next.gen) this.hint = String(error?.message ?? error);
        }
        cx.notify();
      }
      this.draining = false;
    });
  }

  flushTyping(cx) {
    if (!this.typed) return;
    const text = this.typed;
    this.typed = "";
    this.send({ kind: "type", text }, cx);
  }

  keyDown(e, cx) {
    if (!this.live()) return;
    const gen = this.gen;
    if (e.modifiers?.control || e.modifiers?.platform) return;
    const named = NAMED_KEYS[e.key];
    if (named) {
      cx.stop_propagation();
      this.flushTyping(cx);
      this.send({ kind: "key", key: named }, cx);
      return;
    }
    const char = e.key_char;
    if (!char || /[\u0000-\u001f\u007f]/.test(char)) return;
    cx.stop_propagation();
    this.typed += char;
    const round = ++this.typeRound;
    cx.timer.after(TYPE_PAUSE_MS, (cx) => {
      if (round === this.typeRound && gen === this.gen) this.flushTyping(cx);
    });
  }

  lift(p, cx) {
    const press = this.press;
    if (!press) return;
    this.press = null;
    if (press.gen !== this.gen) return;
    const to = p ?? press.last;
    const held = Date.now() - press.at;
    if (Math.hypot(to.x - press.from.x, to.y - press.from.y) < TAP_SLOP) {
      this.send({ kind: "tap", p: press.from, long: held >= LONG_PRESS_MS }, cx);
    } else {
      this.send({ kind: "swipe", from: press.from, to, ms: clamp(held, 120, 2000) }, cx);
    }
  }

  scroll(e, cx) {
    const p = fraction(e);
    if (!p || !e.bounds?.height || !this.live()) return;
    const gen = this.gen;
    const d = e.delta_lines ? { x: e.delta_lines.x * LINE, y: e.delta_lines.y * LINE } : e.delta;
    this.wheel ??= { p, dx: 0, dy: 0 };
    this.wheel.dx += (d?.x ?? 0) / e.bounds.width;
    this.wheel.dy += (d?.y ?? 0) / e.bounds.height;
    const round = ++this.wheelRound;
    cx.timer.after(WHEEL_PAUSE_MS, (cx) => {
      if (round !== this.wheelRound || gen !== this.gen || !this.wheel) return;
      const { p: from, dx, dy } = this.wheel;
      this.wheel = null;
      const to = { x: clamp(from.x + dx, 0.04, 0.96), y: clamp(from.y + dy, 0.04, 0.96) };
      if (Math.hypot(to.x - from.x, to.y - from.y) >= TAP_SLOP) this.send({ kind: "swipe", from, to, ms: 300 }, cx);
    });
  }

  note() {
    const phone = this.shown;
    switch (this.phase.kind) {
      case "live": return null;
      case "none": return "Pick a phone in Lusor Phones to see its screen here.";
      case "waiting": return `${phone?.name}: ${phone?.state}.`;
      case "starting": return phone?.route === "cloud" ? `Taking a screenshot of ${phone.name}…` : `Connecting to ${phone?.name}…`;
      case "error": return this.phase.message;
    }
    return null;
  }

  tool(t, id, icon, tip, enabled, action) {
    return h_flex().id(`tool-${id}`).size(TOOL).flex_none().items_center().justify_center().rounded(6)
      .text_color(enabled ? t.muted : t.dim).tooltip(tip)
      .when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => action(cx)))
      .when(!enabled, (el) => el.opacity(0.5))
      .child(svg(`${ICONS}/${icon}.svg`).size(14).when(id === "refresh" && this.busy, (icon) => icon.spin(900)));
  }

  tools(t) {
    const phone = this.shown;
    const live = this.phase.kind === "live";
    const cloud = phone?.route === "cloud";
    const android = phone?.platform !== "ios";
    const press = (key) => (cx) => this.send({ kind: "key", key }, cx);
    return h_flex().flex_none().items_center().gap(2)
      .when(cloud, (el) => el.child(h_flex().id("live-view").h(TOOL).px(6).gap(4).items_center().rounded(6).cursor_pointer()
        .text_size(12).text_color(t.muted).tooltip("Open this phone's Live View in your browser")
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => cx.open_url(tagAppUrl(this.cloud?.liveViewUrl ?? PHONES_URL)))
        .child("Live View")
        .child(svg(`${ICONS}/external.svg`).size(11))))
      .when(phone, (el) => el
        .child(this.tool(t, "back", "back", android ? "Back" : "Back (edge swipe)", live, press("back")))
        .child(this.tool(t, "home", "home", "Home", live, press("home"))))
      .when(phone && (android || !cloud), (el) => el.child(this.tool(t, "recent", "recent", android ? "Recent apps" : "App switcher", live, press("recent"))))
      .when(cloud, (el) => el.child(this.tool(t, "refresh", "refresh", "Take a new screenshot", !this.busy && !!this.cloud,
        (cx) => cx.spawn((cx) => this.turn([{ type: "state" }, { type: "screenshot" }], cx)))));
  }

  header(t) {
    const phone = this.shown;
    const color = this.phase.kind === "live" ? t.ansi2 : this.phase.kind === "error" ? t.blocked : t.dim;
    return h_flex().h(HEADER).flex_none().gap(8).items_center()
      .child(div().w(8).h(8).flex_none().rounded(4).bg(color))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_size(13).text_color(phone ? t.foreground : t.muted).child(phone?.name ?? "No phone picked"))
        .when(phone, (el) => el.child(div().truncate().text_size(11).text_color(t.dim)
          .child(`${phone.platform === "ios" ? "iPhone" : "Android"} · ${LINKS[phone.link] ?? phone.link}`))))
      .child(this.tools(t));
  }

  screen(t, w, h, radius) {
    return div().id("phone-screen").relative().w(w).h(h).rounded(radius).overflow_hidden().bg("#000000").cursor_pointer()
      .children(this.stack.map((i) => image(this.frames[i]).absolute().top(0).left(0).w(w).h(h).rounded(radius)))
      .on_mouse_down("left", (e) => {
        this.focus.focus();
        const p = fraction(e);
        if (p && this.live()) this.press = { from: p, last: p, at: Date.now(), gen: this.gen };
      })
      .on_mouse_move((e) => {
        const p = fraction(e);
        if (this.press && p) this.press.last = p;
      })
      .on_mouse_up("left", (e, cx) => this.lift(fraction(e), cx))
      .on_hover((hovered, cx) => {
        if (!hovered) this.lift(null, cx);
      })
      .on_scroll_wheel((e, cx) => this.scroll(e, cx));
  }

  render() {
    const t = theme();
    const note = this.note();
    const cloud = this.shown?.route === "cloud";
    const maxH = this.area.height - HEADER - HINT - 4 * PAD - 2 * BEZEL - 2;
    const maxW = this.area.width - 2 * PAD - 2 * BEZEL - 2;
    const screenH = Math.max(120, Math.min(maxH, maxW / this.aspect));
    const screenW = Math.round(screenH * this.aspect);
    const radius = Math.round(screenW * 0.08);
    const screen = note == null
      ? this.screen(t, screenW, screenH, radius)
      : v_flex().w(screenW).h(screenH).rounded(radius).bg("#000000").items_center().justify_center().p(20).gap(12)
          .child(div().text_size(12).text_color("#a1a1aa").whitespace_normal().text_center().child(note))
          .when(this.phase.kind === "none", (el) => el.child(h_flex().id("add-cloud").gap(5).items_center().cursor_pointer()
            .text_size(12).text_color("#e4e4e7").hover((s) => s.text_color("#ffffff"))
            .on_click((_e, cx) => cx.open_url(PHONES_URL))
            .child("Add a Lusor Cloud Phone")
            .child(svg(`${ICONS}/external.svg`).size(11))));
    const hint = this.hint ?? (this.phase.kind === "live"
      ? cloud ? "Click, drag or type. The screen refreshes after each." : "Click to tap, drag to swipe, type to send text."
      : "");
    return v_flex().id("lusor-phones-screen").size_full().p(PAD).gap(PAD).text_color(t.foreground)
      .track_focus(this.focus)
      .on_key_down((e, cx) => this.keyDown(e, cx))
      .on_size_change((size, cx) => {
        const zoom = Number(settings()?.zoom) || 1;
        this.area = { width: size.width / zoom, height: size.height / zoom };
        cx.notify();
      })
      .child(this.header(t))
      .child(v_flex().flex_1().min_h(0).items_center().justify_center()
        .child(div().p(BEZEL).rounded(radius + BEZEL).bg("#1c1c1e").border(1).border_color("#3a3a3c").child(screen)))
      .child(div().h(HINT).flex_none().truncate().text_center().text_size(11)
        .text_color(this.hint ? t.blocked : t.dim).child(hint));
  }
}
