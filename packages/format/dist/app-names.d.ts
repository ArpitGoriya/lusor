/**
 * Lusor app names: the host of an `app://` address (`app://amazon`), and the id the app has on each platform. One table for
 * every reader of an address: agent-service's `scrape` and `crawl` open the app by it, and the API's `map` finds the app's
 * recordings by it.
 *
 * The names cover the system apps and the app catalog's common apps. Each Android package and iPhone bundle id was looked up
 * in its own store; an app with no listing on one platform is not named here.
 */
export declare const APP_NAMES: Readonly<Record<string, {
    readonly android: string;
    readonly ios: string;
}>>;
/**
 * The app id an `app://` host names on `platform`: a raw package or bundle id (it has a dot) as written, a Lusor name as its
 * id there, or null for a name this table does not hold.
 */
export declare function appIdFor(host: string, platform: "android" | "ios"): string | null;
//# sourceMappingURL=app-names.d.ts.map