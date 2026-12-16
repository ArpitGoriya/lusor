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
export {};
//# sourceMappingURL=types.js.map