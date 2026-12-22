/**
 * Extra checks beyond check.mjs. Each one changes the StayBook fixture in a way
 * a real app could, and checks the agent still books the right thing (or stops
 * with a clear error when it should).
 *
 * Run from the repo root:
 *   node challenges/submissions/ArpitGoriya/extra-checks.mjs
 */
import { loadFixture, SimulatedDevice } from "../../mobile-agent-debug/harness.mjs";
import { bookStay } from "./solution.mjs";

const base = loadFixture();
const APP = base.app;
const screenOf = (f, seq) => f.screens.find((s) => s.seq === seq);
const setText = (f, seq, name, text) => {
  const el = screenOf(f, seq).elements.find((e) => e.res === `${APP}:id/${name}`);
  el.text = text;
};
const renumber = (s) => s.elements.forEach((e, i) => (e.ref = `e${i}`));

const EXPECTED = {
  hotel: "Harborview Hotel",
  room: "Deluxe King",
  nights: 3,
  roomSubtotalUsd: 540,
  taxesUsd: 66,
  totalUsd: 606,
  confirmationCode: "SB-84920",
};

const cases = [
  {
    name: "refs shifted on every screen",
    fixture() {
      const f = structuredClone(base);
      for (const s of f.screens) {
        s.elements.unshift({
          ref: "x", text: "", desc: "Status bar", res: `${APP}:id/status_bar`,
          bounds: [0, 0, 1080, 60], clickable: false, enabled: true,
        });
        renumber(s);
      }
      return f;
    },
    expect: EXPECTED,
  },
  {
    name: "available room listed first, sold-out room second, new room name",
    fixture() {
      const f = structuredClone(base);
      const rooms = screenOf(f, 4);
      const head = rooms.elements.slice(0, 2);
      const soldOut = rooms.elements.slice(2, 6);
      const open = rooms.elements.slice(6, 10);
      open[0].text = "Harbor Suite";
      open[3].desc = "Book Harbor Suite (Available)";
      rooms.elements = [...head, ...open, ...soldOut];
      renumber(rooms);
      setText(f, 6, "confirm_room", "Harbor Suite, 3 nights");
      return f;
    },
    expect: { ...EXPECTED, room: "Harbor Suite" },
  },
  {
    name: "prices with thousands separators and cents",
    fixture() {
      const f = structuredClone(base);
      setText(f, 5, "promo_strike_price", "$1,499.00");
      setText(f, 5, "nightly_rate", "$420.17/night");
      setText(f, 5, "room_subtotal", "$1,260.50 total for 3 nights");
      setText(f, 5, "taxes_and_fees", "+ $151.26 taxes and fees");
      setText(f, 6, "confirm_grand_total", "Total charged: $1,411.76");
      return f;
    },
    expect: { ...EXPECTED, roomSubtotalUsd: 1260.5, taxesUsd: 151.26, totalUsd: 1411.76 },
  },
  {
    name: "different popup: icon-only X close button and a 'Start free trial' button",
    fixture() {
      const f = structuredClone(base);
      const popup = screenOf(f, 1).elements;
      const accept = popup.find((e) => e.res === `${APP}:id/promo_accept`);
      const close = popup.find((e) => e.res === `${APP}:id/promo_dismiss`);
      accept.text = "Start free trial";
      accept.desc = "Start 7-day free trial";
      close.text = "";
      close.desc = "Close";
      // Put the trial button first so a careless agent would hit it.
      screenOf(f, 1).elements = [accept, ...popup.filter((e) => e !== accept)];
      renumber(screenOf(f, 1));
      return f;
    },
    expect: EXPECTED,
  },
  {
    name: "stale snapshot right before a tap (recovers without restarting)",
    fixture: () => structuredClone(base),
    // The device hands back an outdated snapshot once on the filtered screen,
    // as if the UI changed between reading it and tapping.
    wrap(device) {
      let fired = false;
      const realSnapshot = device.snapshot.bind(device);
      device.snapshot = () => {
        const s = realSnapshot();
        if (s.seq === 3 && !fired) {
          fired = true;
          return { ...s, seq: 2 };
        }
        return s;
      };
      return device;
    },
    expect: EXPECTED,
    expectStale: 1,
  },
  {
    name: "charged amount differs from review (must stop, not return numbers)",
    fixture() {
      const f = structuredClone(base);
      setText(f, 6, "confirm_grand_total", "Total charged: $645");
      return f;
    },
    expectError: /charged \$645/,
  },
];

let failed = 0;
for (const c of cases) {
  let device = new SimulatedDevice(c.fixture());
  if (c.wrap) device = c.wrap(device);
  const problems = [];
  try {
    const result = bookStay(device);
    if (c.expectError) problems.push(`expected an error, got ${JSON.stringify(result)}`);
    for (const [k, v] of Object.entries(c.expect ?? {})) {
      if (result[k] !== v) problems.push(`${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(result[k])}`);
    }
  } catch (err) {
    if (!c.expectError || !c.expectError.test(err.message)) problems.push(`threw: ${err.message}`);
  }
  if (device.joinPlusAttempts) problems.push('tapped "Join Plus"');
  if (device.soldOutAttempts) problems.push("tapped a sold-out Book button");
  if (device.clearFilterAttempts) problems.push("cleared the filter");
  if (device.interceptedCount) problems.push(`${device.interceptedCount} tap(s) blocked by the modal`);
  if ((device.staleErrorCount ?? 0) !== (c.expectStale ?? 0)) {
    problems.push(`stale errors: expected ${c.expectStale ?? 0}, got ${device.staleErrorCount}`);
  }

  if (problems.length) {
    failed += 1;
    console.error(`FAIL: ${c.name}`);
    for (const p of problems) console.error(`  - ${p}`);
  } else {
    console.log(`PASS: ${c.name}`);
  }
}

if (failed) process.exit(1);
console.log(`ALL ${cases.length} EXTRA CHECKS PASSED`);
