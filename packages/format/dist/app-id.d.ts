/**
 * App-identifier grammar, shared by Android package names and iOS bundle ids:
 *
 *   Android package name   `com.instagram.android`
 *   iOS bundle id          `com.burbn.instagram`
 *
 * Rules:
 *   - reverse-DNS: at least two dot-separated segments. A single segment such
 *     as `instagram` is not an app identifier on either platform.
 *   - every segment starts with a letter (`com.1invalid.app` is refused).
 *   - segment bodies use `[A-Za-z0-9_-]`. Hyphens are allowed because Apple
 *     allows them in bundle ids; Android package names never contain one.
 */
/** Canonical app-identifier pattern. See the module docblock for the rules. */
export declare const APP_ID_RE: RegExp;
/** Longest identifier accepted. Both platforms sit far below this in practice. */
export declare const APP_ID_MAX_LEN = 255;
/**
 * True when `value` is a well-formed app identifier (Android package name or
 * iOS bundle id). Length-checked first so a pathological input cannot be fed
 * to the regex engine.
 */
export declare function isValidAppId(value: string): boolean;
//# sourceMappingURL=app-id.d.ts.map