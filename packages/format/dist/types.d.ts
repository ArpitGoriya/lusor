/**
 * Wire types for the Lusor UI formatter.
 *
 * `StructuredNode` is the JSON shape of one node in a phone's
 * accessibility-tree snapshot, as a device reader sends it and as
 * `formatElements` reads it. Field names are snake_case on the wire; keep
 * them unchanged in transit.
 *
 * Optional fields are additive. A reader that does not report a field
 * leaves it out. An absent optional field means "not reported" (unknown),
 * never `false`, zero or empty.
 */
/** Axis-aligned rectangle in device pixels. */
export interface Bounds {
    left: number;
    top: number;
    right: number;
    bottom: number;
}
/** Boolean flags from `AccessibilityNodeInfo`. */
export interface NodeFlags {
    clickable: boolean;
    focusable: boolean;
    checkable: boolean;
    scrollable: boolean;
    long_clickable: boolean;
    focused: boolean;
    enabled: boolean;
    /**
     * On/off state of a checkable node (switch, checkbox, chip).
     * Absent means "not reported", never false.
     */
    checked?: boolean;
    /** The active tab or chip. Absent means "not reported", never false. */
    selected?: boolean;
    /** A password field. Absent means "not reported", never false. */
    password?: boolean;
}
/**
 * One node from an accessibility-tree walk. A snapshot lists its nodes in
 * depth-first pre-order; that order sets the rendered tree order and the
 * `[N]` index numbering.
 */
export interface StructuredNode {
    /** Deterministic device-side ID for this dump, e.g. "node_001". */
    stable_id: string;
    /** Fully-qualified Android class name, e.g. "android.widget.EditText". */
    class_name: string;
    /** Resource ID if available, e.g. "com.app:id/search". */
    resource_id: string | null;
    /** Node text content. */
    text: string | null;
    /** Accessibility content description. */
    content_desc: string | null;
    /** Element bounds in device pixels. */
    bounds: Bounds;
    /** Depth in the UI hierarchy tree (0 = root). */
    depth: number;
    /** Fraction of the node visible on screen, 0–100. */
    visibility_pct: number;
    /** Accessibility flags. */
    flags: NodeFlags;
    /**
     * Current, min and max value of a slider, progress bar or rating bar.
     * Absent means "not reported".
     */
    range?: {
        current: number;
        min: number;
        max: number;
    };
    /**
     * Web lists only: an off-screen web row kept with its true rectangle
     * `[left, top, right, unclippedBottom]` and `visibility_pct: 0`. Absent on every other node.
     */
    offscreen?: true;
    /**
     * Web and native lists: the node sits in row `index` (0-based: CollectionItemInfo.rowIndex, a
     * RecyclerView's adapter position) of the list `list` (the list container's `stable_id`), which has
     * `count` rows (0 = the list reports no size). Absent means "not reported".
     */
    row?: {
        index: number;
        count: number;
        list: string;
    };
    /**
     * On an on-screen `scrollable` node, whether its own action list still offers a scroll
     * forward / backward (SCROLL_FORWARD or SCROLL_DOWN / SCROLL_BACKWARD or SCROLL_UP). Absent means
     * not scrollable or not reported (unknown), never false.
     */
    can_scroll_forward?: boolean;
    can_scroll_backward?: boolean;
    /**
     * On the same nodes, the axis the node scrolls on, from its directional scroll/page actions
     * and its off-screen pages beside it (a ViewPager's). Absent means unknown (no signal, or both axes).
     */
    scroll_axis?: "horizontal" | "vertical";
    /**
     * The node's paint position among its siblings (getDrawingOrder: 1 = painted first, underneath),
     * custom child order and elevation included. The child list is sorted by screen position, so tree order is not paint
     * order. Absent means "not reported" (no order, a root, or a parent the capture dropped).
     */
    drawing_order?: number;
    /**
     * On an on-screen `scrollable` node that is the one of its class on the screen, the last
     * scroll-event `ItemCount` of that class, received after the device's last action began. A cross-check only (an app's
     * count may include headers). Absent means no such event or ambiguous (unknown), never zero.
     */
    item_count?: number;
    /**
     * With `item_count`, the same scroll event's first and last visible positions (FromIndex /
     * ToIndex, 0-based, `from_index <= to_index < item_count`). Absent means the event carried no valid range (unknown).
     */
    from_index?: number;
    to_index?: number;
    /**
     * The node is a whole on-screen keyboard window (bounds only, keys not walked, every flag
     * false). The keyboard's rectangle, never an element: consumers keep it out of the element list. Absent on every
     * other node.
     */
    input_method?: true;
}
/**
 * The device's own clock, as the `device_clock` verb replies with it. The
 * device formats `local` with its own time zone rules, so a reader needs no
 * time zone database to know the device's date.
 */
export interface DeviceClock {
    /** The device's wall clock, milliseconds since the Unix epoch. */
    epoch_ms: number;
    /** Local time, ISO-8601 with its offset: `"2023-10-15T14:03:22-04:00"`. */
    local: string;
    /** Zone id: `"America/New_York"`. */
    tz: string;
    /** The UTC offset in effect, in minutes, daylight saving included: `-240`. */
    utc_offset_minutes: number;
    /**
     * `true` when the time is not the device's own clock (iOS: the phone's zone
     * with the computer's clock). Absent means `false`.
     */
    approximate?: boolean;
}
/**
 * Presentation tier for `formatElements`.
 *
 * - `'default'` — an indented tree, one line per node, ending in
 *   `[L,T][R,B]` bounds. Readers parse this line shape, so any change to it
 *   is a wire-format break.
 * - `'compact'` — flat, 60–70% fewer tokens. Only interactive nodes
 *   are emitted, no indentation, no resource_id, bounds collapsed to a
 *   single `@cx,cy` centre.
 * - `'full'` — all attributes, including raw class name, depth,
 *   visibility, and every accessibility flag. For debug timelines
 *   and skills that want every flag.
 */
export type Verbosity = 'compact' | 'default' | 'full';
/**
 * Subset filter applied **before** indices are assigned.
 *
 * - `'all'` (default) — no filter.
 * - `'clickable'` — `enabled && (clickable || long_clickable ||
 *   scrollable || focusable || checkable)`, the `isInteractive`
 *   predicate.
 * - `'focused'` — `flags.focused === true`.
 * - `'editable'` — class name matches `EDITABLE_CLASS` (`EditText`,
 *   `TextField`, `SearchField`, `AutoCompleteTextView`, `TextInput`, …).
 */
export type OnlyFilter = 'all' | 'clickable' | 'focused' | 'editable';
export interface FormatOptions {
    verbosity?: Verbosity;
    only?: OnlyFilter;
}
/**
 * Map entry returned by `formatElements`: index `N` (1-based, from the
 * `[N]` markers in the rendered tree) → enough info for the agent to
 * resolve `tap_element(N)` to a coordinate or a stable_id callback.
 */
export interface InteractiveElement {
    /** 1-based index matching the `[N]` prefix in the formatted output. */
    index: number;
    /** Bounds in device pixels. */
    bounds: Bounds;
    /** Stable ID from the source node. */
    stable_id: string;
}
export interface FormatResult {
    /** The rendered LLM-facing element tree string. */
    elements: string;
    /** Count of interactive `[N]`-indexed elements in the output. */
    element_count: number;
    /** Index → element map, for `tap_element(N)` resolution. */
    interactive: InteractiveElement[];
}
//# sourceMappingURL=types.d.ts.map