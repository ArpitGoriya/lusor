# `@lusor/format`

TypeScript formatter for Lusor UI structured-node payloads. It renders a
phone's accessibility-tree snapshot as the element tree an LLM reads, with
`[N]` indices on the nodes the agent can act on.

## Use it from a clone

`@lusor/format` is not published to npm yet. Use it from a clone of this
repository. `dist/` is committed, so there is no build step.

Import the build directly. From the root of the clone:

```js
import { formatElements } from './packages/format/dist/index.js';
```

Or add it as a local dependency of your own package:

```json
{
  "dependencies": {
    "@lusor/format": "file:../format"
  }
}
```

The path is relative to your `package.json`. `file:../format` fits a
package that sits next to this one under `packages/`. From anywhere else,
point it at `<clone>/packages/format`. Run `npm install`, then import
from `'@lusor/format'`.

The package has zero runtime dependencies. It needs Node 18 or later
for native ESM. Type declarations are in `dist/index.d.ts`.

## Quick start

Save this as `quickstart.mjs` at the root of the clone:

```js
import { formatElements } from './packages/format/dist/index.js';

// A small snapshot: a frame, a search field, a scan button and a price slider.
const nodes = [
  {
    stable_id: 'node_001',
    class_name: 'android.widget.FrameLayout',
    resource_id: null,
    text: null,
    content_desc: null,
    bounds: { left: 0, top: 0, right: 1080, bottom: 2340 },
    depth: 0,
    visibility_pct: 100,
    flags: {
      clickable: false, focusable: false, checkable: false, scrollable: false,
      long_clickable: false, focused: false, enabled: true,
    },
  },
  {
    stable_id: 'node_002',
    class_name: 'android.widget.EditText',
    resource_id: 'com.example.shop:id/search_box',
    text: null,
    content_desc: 'Search',
    bounds: { left: 132, top: 80, right: 1080, bottom: 260 },
    depth: 1,
    visibility_pct: 100,
    flags: {
      clickable: true, focusable: true, checkable: false, scrollable: false,
      long_clickable: false, focused: false, enabled: true,
    },
  },
  {
    stable_id: 'node_003',
    class_name: 'android.widget.ImageView',
    resource_id: 'com.example.shop:id/scan_button',
    text: null,
    content_desc: 'Scan',
    bounds: { left: 912, top: 110, right: 1044, bottom: 242 },
    depth: 1,
    visibility_pct: 100,
    flags: {
      clickable: true, focusable: false, checkable: false, scrollable: false,
      long_clickable: false, focused: false, enabled: true,
    },
  },
  {
    stable_id: 'node_004',
    class_name: 'android.widget.SeekBar',
    resource_id: 'com.example.shop:id/min_price_slider',
    text: null,
    content_desc: 'Minimum price',
    bounds: { left: 435, top: 806, right: 945, bottom: 818 },
    depth: 1,
    visibility_pct: 100,
    flags: {
      clickable: false, focusable: true, checkable: false, scrollable: false,
      long_clickable: false, focused: false, enabled: true,
    },
  },
];

// Default rendering: one line per node, interactive nodes numbered.
const { elements, interactive } = formatElements(nodes);
console.log(elements);

// Tap by index: `interactive[N - 1]` carries the bounds and stable_id.
const target = interactive.find((e) => e.index === 1);
console.log(target?.bounds);
```

Run it:

```bash
node quickstart.mjs
```

Output:

```
<FrameLayout />  [0,0][1080,2340]
    [1]<EditText id="search_box" /> "Search"  [132,80][1080,260]
    [2]<ImageView id="scan_button" /> "Scan"  [912,110][1044,242]
    [3]<SeekBar id="min_price_slider" /> "Minimum price"  [435,806][945,818]
{ left: 132, top: 80, right: 1080, bottom: 260 }
```

## Verbosity tiers

`formatElements(nodes, { verbosity })`:

| Tier | Line shape | Use case |
|---|---|---|
| `'compact'` | `[1] Button "Sign in" @540,1180` | The next tap only. A flat list of interactive nodes, bounds collapsed to the centre. 60 to 70% fewer tokens than `default`. |
| `'default'` (default) | `[1]<Button id="signin_btn" /> "Sign in"  [320,1100][760,1260]` | An indented tree with every node. Each line ends in `[L,T][R,B]` bounds, so readers can parse it with one regex. |
| `'full'` | `[1]<Button id="signin_btn" class="android.widget.Button" bounds="..." depth=2 visibility=100 focused=false enabled=true clickable=true ... /> "Sign in"` | Debugging, or a skill that wants every accessibility flag. |

[`src/format.ts`](./src/format.ts) specifies the shape of every line.
`tests/format.test.ts` pins the line shapes it renders.

## Filter modes

`formatElements(nodes, { only })` and `filterByType(nodes, only)`:

| `only` | Behaviour |
|---|---|
| `'all'` (default) | No filter. Every node is rendered. |
| `'clickable'` | `flags.enabled && (clickable \|\| long_clickable \|\| scrollable \|\| focusable \|\| checkable)`, the `isInteractive` predicate. |
| `'focused'` | `flags.focused === true`. |
| `'editable'` | `class_name` matches `EDITABLE_CLASS`: `EditText`, `TextField`, `SearchField`, `AutoCompleteTextView`, `TextInput` and similar. |

The filter runs **before** indices are assigned, so the `[N]` numbers in
the rendered string line up 1:1 with the returned `interactive[]` array.
Non-interactive nodes appear in the tree without an index, for spatial
context.

## Optional fields

`StructuredNode` has optional fields such as `flags.checked`,
`flags.selected`, `range`, `row` and `can_scroll_forward`. A reader that
does not report a field leaves it out. An absent field means "not
reported", never `false` or zero. The formatter prints a marker such as
` Checked` or ` Value 3 (min 0, max 10)` only when the field is present.

## Sanitisation

`sanitizeForPrompt(text)` is exported for user-controlled strings that
you render outside the element tree, such as action-history lines or
verification prompts. It does three things, in order:

1. Replace the XML envelope tags `<user_task>`, `<ui_elements>` and
   `<action_history>`, and their closing pairs, with bracketed
   equivalents.
2. Escape every remaining `<` to `&lt;`.
3. Splice a zero-width space (U+200B) into a short list of jailbreak
   keywords, such as `ignore all`, `disregard` and `system:`. A person
   reads the same text, but the LLM no longer sees one token.

`formatElements` already applies the sanitiser to `text`,
`content_desc` and the short `resource_id`. Call `sanitizeForPrompt`
directly only for a prompt fragment that is not part of the element tree.

## Type contract

`StructuredNode` is the wire shape between the device's accessibility
walk and every renderer. Field names are snake_case. Keep them unchanged
in transit.

## Development

`package-lock.json` is this package's only lockfile. Install with `npm ci`,
which fails when `package.json` and the lock disagree. `bun.lock` and
`pnpm-lock.yaml` are ignored, so a second dependency tree cannot appear.

`dist/` is committed because consumers take this package as a `file:`
dependency, and not every package manager runs `prepare` for one.
`npm run verify:dist` recompiles `src/` and fails if `dist/` is stale. CI runs
`npm ci --ignore-scripts`, then `verify:dist`, `typecheck` and `bun run check`.
`bun test` runs the suite in `tests/`.

## File layout

```
packages/format/
├── README.md
├── package.json
├── tsconfig.json
├── scripts/
│   ├── check.ts            # package boundary check (bun run check)
│   └── verify-dist-fresh.mjs
├── src/
│   ├── index.ts            # re-exports
│   ├── types.ts            # StructuredNode, FormatOptions, …
│   ├── sanitize.ts         # sanitizeForPrompt
│   ├── filter.ts           # filterByType, isInteractive, isEditable
│   ├── format.ts           # formatElements (compact / default / full)
│   ├── app-id.ts           # app identifier grammar
│   ├── app-names.ts        # app name to identifier lookup
│   └── keys.ts             # PRESS_KEYS
└── tests/
    └── format.test.ts      # bun test
```
