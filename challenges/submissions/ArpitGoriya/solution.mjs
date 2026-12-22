/**
 * StayBook booking agent (Track 1, mobile-agent-debug).
 *
 * The agent follows one rule on every step: look at the screen it is on right
 * now, find the control by what it means (resource id, label, enabled state),
 * tap it with the ref from that same snapshot, and check the tap's result.
 * Nothing found on one screen is reused on the next one.
 *
 * Zero dependencies. Node 18+.
 */

const DEFAULT_GOAL = {
  hotel: "Harborview Hotel",
  filter: "Free cancellation",
};

// How the agent spots the button that closes a popup, in any app:
// its visible text is a common "no" phrase, or its accessibility label says
// close/dismiss (icon-only X buttons usually have text "" and desc "Close").
// "Cancel" is left out on purpose: in a real app it can cancel an order.
const DISMISS_TEXT = ["not now", "no thanks", "no, thanks", "maybe later", "skip for now", "dismiss", "close"];
const DISMISS_DESC = /\b(dismiss|close)\b/i;
// Safety: never treat a button as "dismiss" if it could cost money or sign the
// user up, even if its label is unusual. "Join Plus" fails this on its own.
const NEVER_TAP = /(join|subscribe|upgrade|buy|purchase|accept|start|trial|pay|\$)/i;

/** Throws a clear error when the agent can't continue safely. */
class AgentError extends Error {
  constructor(message) {
    super(message);
    this.name = "AgentError";
  }
}

// ---------- reading the screen ----------

/** Full resource id for a short name, e.g. "room_subtotal" -> "com.staybook.app:id/room_subtotal". */
function resId(screen, name) {
  return `${screen.app}:id/${name}`;
}

function byRes(screen, name) {
  return screen.elements.filter((el) => el.res === resId(screen, name));
}

function oneByRes(screen, name) {
  const found = byRes(screen, name);
  if (found.length !== 1) {
    throw new AgentError(
      `expected exactly one "${name}" on seq ${screen.seq} (${screen.name}), found ${found.length}`
    );
  }
  return found[0];
}

/**
 * Parses the first dollar amount in a string into integer cents.
 * "$540 total for 3 nights" -> 54000, "+ $1,234.50 taxes" -> 123450.
 * Cents avoid floating-point errors when adding money.
 */
function parseCents(text, what) {
  const m = String(text).match(/\$\s*(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{1,2}))?/);
  if (!m) throw new AgentError(`no dollar amount in ${what}: "${text}"`);
  const dollars = Number(m[1].replace(/,/g, ""));
  const cents = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
  return dollars * 100 + cents;
}

function parseNights(text, what) {
  const m = String(text).match(/(\d+)\s*nights?/i);
  if (!m) throw new AgentError(`no night count in ${what}: "${text}"`);
  return Number(m[1]);
}

const toUsd = (cents) => cents / 100;

/** A visible "Not now"-style button that closes an overlay, or null. */
function findDismiss(screen) {
  return (
    screen.elements.find(
      (el) =>
        el.clickable &&
        el.enabled &&
        !NEVER_TAP.test(el.text) &&
        !NEVER_TAP.test(el.desc) &&
        (DISMISS_TEXT.includes(el.text.trim().toLowerCase()) || DISMISS_DESC.test(el.desc))
    ) ?? null
  );
}

// ---------- acting ----------

/**
 * Taps the element chosen by `pick`. Pass `screen` when the caller has just
 * read the current screen, so the agent doesn't read it twice; otherwise a
 * fresh snapshot is taken.
 *
 * - Bug 3 (stale refs): the ref always comes from the snapshot taken just
 *   before the tap. If the screen still changed under us, the device throws
 *   StaleRefError with the current screen in err.screen; we pick again on that
 *   screen and retry once, without going back or clearing anything.
 * - Bug 2 (overlays): if a tap is intercepted, we close the overlay with its
 *   dismiss button and retry once.
 * - Any other rejected tap stops the agent with the device's reason.
 */
function act(device, pick, what, screen = device.snapshot()) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const el = pick(screen);
    if (!el) throw new AgentError(`could not find ${what} on seq ${screen.seq} (${screen.name})`);

    let result;
    try {
      result = device.tap({ ref: el.ref, seq: screen.seq });
    } catch (err) {
      if (err?.code !== "stale_ref" || !err.screen) throw err;
      screen = err.screen; // fresh screen from the device: re-resolve on it
      continue;
    }

    if (result.ok) return result;

    if (result.intercepted) {
      const dismiss = findDismiss(screen);
      if (!dismiss) throw new AgentError(`${what} was blocked by an overlay with no dismiss button`);
      const closed = device.tap({ ref: dismiss.ref, seq: screen.seq });
      if (!closed.ok) throw new AgentError(`could not dismiss overlay: ${closed.reason}`);
      screen = device.snapshot();
      continue;
    }

    throw new AgentError(`tap on ${what} (${el.ref}) was rejected: ${result.reason}`);
  }
  throw new AgentError(`gave up on ${what} after 3 attempts`);
}

/**
 * Groups a rooms screen into cards: each "room_title" starts a card, and the
 * elements after it (status, price, Book button) belong to that card until
 * the next title. This pairs every Book button with its own room, so two
 * buttons that both say "Book" are never confused.
 */
function roomCards(screen) {
  const cards = [];
  for (const el of screen.elements) {
    if (el.res === resId(screen, "room_title")) cards.push({ name: el.text, book: null, status: "" });
    else if (!cards.length) continue;
    else if (el.res === resId(screen, "room_status")) cards.at(-1).status = el.text;
    else if (el.res === resId(screen, "btn_book")) cards.at(-1).book = el;
  }
  return cards;
}

// ---------- the flow ----------

export function bookStay(device, goal = DEFAULT_GOAL) {
  // Step 1. Bug 2: a promo sheet covers the results. Close it with "Not now"
  // before touching anything underneath. (act() also handles an overlay that
  // shows up later, through the "intercepted" result.)
  // The first screen we read is reused by whichever step runs first, so the
  // agent reads each screen once: 6 reads and 5 taps for 6 screens.
  const first = device.snapshot();
  const popup = findDismiss(first);
  if (popup) act(device, findDismiss, "popup dismiss button", first);

  // Step 2. Turn on the filter.
  act(
    device,
    (s) => byRes(s, "chip_free_cancel").find((el) => el.text.startsWith(goal.filter)),
    `"${goal.filter}" filter chip`,
    popup ? undefined : first
  );

  // Step 3. Bug 3: the filter tap rebuilt the list and every ref moved
  // (Harborview went from e6 to e5). We look the hotel up again on the new
  // screen by name instead of reusing the ref we saw before.
  act(
    device,
    (s) => byRes(s, "hotel_card_title").find((el) => el.text === goal.hotel),
    `hotel "${goal.hotel}"`
  );

  // Step 4. Bug 4: there are two "Book" buttons. Pick the first room whose
  // own Book button is enabled, and remember that room's name.
  let room = null;
  act(
    device,
    (s) => {
      const card = roomCards(s).find((c) => c.book && c.book.enabled && c.book.clickable);
      room = card?.name ?? null;
      return card?.book ?? null;
    },
    "an available room's Book button"
  );

  // Step 5. Bug 1: the review screen shows four dollar figures. Read the two
  // that make up the charge by their ids (3-night subtotal and taxes) and
  // ignore the crossed-out promo price and the nightly rate.
  const review = device.snapshot();
  const subtotalEl = oneByRes(review, "room_subtotal");
  const subtotalCents = parseCents(subtotalEl.text, "room subtotal");
  const taxesCents = parseCents(oneByRes(review, "taxes_and_fees").text, "taxes and fees");
  const nights = parseNights(subtotalEl.text, "room subtotal");
  const totalCents = subtotalCents + taxesCents;
  const hotel = oneByRes(review, "checkout_hotel").text;

  act(device, (s) => byRes(s, "btn_confirm").find((el) => el.enabled), "Confirm booking", review);

  // Step 6. Read the confirmation, and check that what was charged matches
  // what we reviewed. If it doesn't, say so instead of returning wrong numbers.
  const done = device.snapshot();
  const codeText = oneByRes(done, "confirm_code").text;
  const code = codeText.match(/#\s*([A-Z0-9-]+)/)?.[1];
  if (!code) throw new AgentError(`no confirmation code in "${codeText}"`);

  const charged = parseCents(oneByRes(done, "confirm_grand_total").text, "total charged");
  if (charged !== totalCents) {
    throw new AgentError(
      `charged $${toUsd(charged)} but review showed $${toUsd(subtotalCents)} + $${toUsd(taxesCents)} = $${toUsd(totalCents)}`
    );
  }
  if (hotel !== goal.hotel) throw new AgentError(`booked "${hotel}", expected "${goal.hotel}"`);

  return {
    hotel,
    room,
    nights,
    roomSubtotalUsd: toUsd(subtotalCents),
    taxesUsd: toUsd(taxesCents),
    totalUsd: toUsd(totalCents),
    confirmationCode: code,
  };
}

export default bookStay;
