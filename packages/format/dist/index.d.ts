/**
 * `@lusor/format` — TypeScript formatter for Lusor UI structured-node
 * payloads.
 *
 * Renders a phone's accessibility-tree snapshot (`StructuredNode[]`) as
 * the element tree an LLM reads, with `[N]` indices for the nodes it can
 * act on.
 *
 * Quick start:
 *
 *   ```ts
 *   import { formatElements, filterByType } from '@lusor/format';
 *
 *   // Default verbosity: an indented tree, one line per node:
 *   const { elements, element_count, interactive } = formatElements(nodes);
 *
 *   // Trim to "just the actionable widgets" for a compact prompt:
 *   const tight = formatElements(nodes, { verbosity: 'compact', only: 'clickable' });
 *
 *   // Or filter ahead of formatting:
 *   const buttons = filterByType(nodes, 'clickable');
 *   ```
 */
export { formatElements, STATE_MARKERS_SOURCE } from './format.js';
export { filterByType, isInteractive, isActionable, isEditable, EDITABLE_CLASS } from './filter.js';
export { sanitizeForPrompt } from './sanitize.js';
export { APP_ID_RE, APP_ID_MAX_LEN, isValidAppId } from './app-id.js';
export { PRESS_KEYS, type PressKey } from './keys.js';
export { APP_NAMES, appIdFor } from './app-names.js';
export type { Bounds, NodeFlags, StructuredNode, Verbosity, OnlyFilter, FormatOptions, FormatResult, InteractiveElement, DeviceClock, } from './types.js';
//# sourceMappingURL=index.d.ts.map