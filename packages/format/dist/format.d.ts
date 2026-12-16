/**
 * `formatElements` — render a `StructuredNode[]` into the LLM-facing
 * tree string.
 *
 * `verbosity: 'default'` renders one line per node ending in `[L,T][R,B]`
 * bounds. Display text is a JSON string, so an observed line break reads
 * as `\n`, and editable text is capped with an explicit marker.
 *
 * `'compact'` and `'full'` are opt-in tiers with their own line shapes.
 *
 * Filtering with `only !== 'all'` runs **before** index assignment, so
 * the `[N]` numbering in the rendered string corresponds 1:1 with the
 * returned `interactive[]` array.
 */
import type { StructuredNode, FormatOptions, FormatResult } from './types.js';
/**
 * On/off markers, rendered after the display text.
 *
 *   ` Checked` / ` Unchecked`  on checkable nodes that report `checked`
 *   ` Selected`                when `selected` is true
 *   ` Disabled`                on an actionable node (`isActionable`) with `enabled=false`
 *   ` Value C (min A, max B)`  on nodes that report a `range`
 *
 * Each marker needs its optional field. A node without the field gets no
 * marker, so absent stays "not reported" rather than reading as off. The
 * markers sit before the bounds so every `[L,T][R,B]`-terminated line regex
 * still matches.
 */
/**
 * The grammar of what `stateMarkers` can emit, in its order, as a RegExp source with no capturing
 * groups. Readers of a rendered tree (element-ids, judge-steering) embed it so a line with any marker combination still
 * parses. Keep it in step with `stateMarkers`.
 */
export declare const STATE_MARKERS_SOURCE: string;
/**
 * Render a UI node list into an LLM-facing tree string plus an index
 * map for `tap_element(N)` resolution.
 *
 * @param nodes  Depth-first pre-order node list from one snapshot.
 *               The order is load-bearing — it defines
 *               the rendered tree order and the index numbering.
 * @param opts   Verbosity tier and filter mode. Defaults to
 *               `{ verbosity: 'default', only: 'all' }`.
 *
 * @returns `{ elements, element_count, interactive }`.
 */
export declare function formatElements(nodes: ReadonlyArray<StructuredNode>, opts?: FormatOptions): FormatResult;
//# sourceMappingURL=format.d.ts.map