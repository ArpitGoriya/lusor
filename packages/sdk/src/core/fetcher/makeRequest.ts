import { Headers } from "./Headers.js";
import { anySignal, getTimeoutSignal } from "./signals.js";

/**
 * Cached result of checking whether the current runtime supports
 * the `cache` option in `Request`. Some runtimes (e.g. Cloudflare Workers)
 * throw a TypeError when this option is used.
 */
let _cacheNoStoreSupported: boolean | undefined;
export function isCacheNoStoreSupported(): boolean {
    if (_cacheNoStoreSupported != null) {
        return _cacheNoStoreSupported;
    }
    try {
        new Request("http://localhost", { cache: "no-store" });
        _cacheNoStoreSupported = true;
    } catch {
        _cacheNoStoreSupported = false;
    }
    return _cacheNoStoreSupported;
}

/**
 * Reset the cached result of `isCacheNoStoreSupported`. Exposed for testing only.
 */
export function resetCacheNoStoreSupported(): void {
    _cacheNoStoreSupported = undefined;
}

const MAX_REDIRECTS = 10;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const BODY_HEADERS = ["content-type", "content-length", "content-encoding", "content-language", "content-location"];

interface Hop {
    url: string;
    method: string;
    headers: Headers | Record<string, string>;
    body: BodyInit | undefined;
}

function isReplayable(body: BodyInit | undefined): boolean {
    return (
        body == null ||
        typeof body === "string" ||
        body instanceof ArrayBuffer ||
        ArrayBuffer.isView(body) ||
        body instanceof Blob ||
        body instanceof URLSearchParams ||
        body instanceof FormData
    );
}

function sameOriginTarget(from: string, location: string): string | undefined {
    try {
        const current = new URL(from);
        const next = new URL(location, current);
        const web = next.protocol === "https:" || next.protocol === "http:";
        return web && next.origin === current.origin ? next.href : undefined;
    } catch {
        return undefined;
    }
}

function markRedirected(response: Response): Response {
    const originalClone = response.clone.bind(response);
    Object.defineProperty(response, "redirected", { value: true, configurable: true });
    Object.defineProperty(response, "clone", {
        value: () => markRedirected(originalClone()),
        configurable: true,
    });
    return response;
}

function nextHop(hop: Hop, status: number, location: string | null, redirects: number): Hop {
    if (redirects >= MAX_REDIRECTS) {
        throw new Error(`Redirect refused: more than ${MAX_REDIRECTS} redirects`);
    }
    if (location == null) {
        throw new Error("Redirect refused: the runtime hides its target");
    }
    const url = sameOriginTarget(hop.url, location);
    if (url == null) {
        throw new Error("Cross-origin redirect refused");
    }
    const method = hop.method.toUpperCase();
    const toGet =
        status === 303 ? method !== "GET" && method !== "HEAD" : (status === 301 || status === 302) && method === "POST";
    if (toGet) {
        const headers = new Headers(hop.headers);
        for (const name of BODY_HEADERS) {
            headers.delete(name);
        }
        return { url, method: "GET", headers, body: undefined };
    }
    if (!isReplayable(hop.body)) {
        throw new Error("Redirect refused: its streamed body cannot be sent again");
    }
    return { ...hop, url };
}

export const makeRequest = async (
    fetchFn: (url: string, init: RequestInit) => Promise<Response>,
    url: string,
    method: string,
    headers: Headers | Record<string, string>,
    requestBody: BodyInit | undefined,
    timeoutMs?: number,
    abortSignal?: AbortSignal,
    withCredentials?: boolean,
    duplex?: "half",
    disableCache?: boolean,
    redirect?: RequestRedirect,
): Promise<Response> => {
    const signals: AbortSignal[] = [];

    let timeoutAbortId: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs != null) {
        const { signal, abortId } = getTimeoutSignal(timeoutMs);
        timeoutAbortId = abortId;
        signals.push(signal);
    }

    if (abortSignal != null) {
        signals.push(abortSignal);
    }
    const newSignals = anySignal(signals);
    try {
        // Modified by Lusor: native fetch keeps custom headers such as X-Api-Key on a cross-origin redirect,
        // so unless the caller picks another redirect mode, requests follow redirects themselves, to their own origin only.
        if (redirect !== undefined && redirect !== "follow" && redirect !== "manual" && redirect !== "error") {
            throw new TypeError(`Invalid redirect mode: ${String(redirect)}`);
        }
        const sameOriginOnly = redirect === undefined || redirect === "follow";
        let hop: Hop = { url, method, headers, body: requestBody };
        for (let redirects = 0; ; redirects++) {
            const response = await fetchFn(hop.url, {
                method: hop.method,
                headers: hop.headers,
                body: hop.body,
                signal: newSignals,
                credentials: withCredentials ? "include" : undefined,
                redirect: (sameOriginOnly ? "manual" : redirect) as RequestRedirect,
                // @ts-ignore
                duplex,
                ...(disableCache && isCacheNoStoreSupported() ? { cache: "no-store" as RequestCache } : {}),
            });
            const location = REDIRECT_STATUSES.has(response.status) ? response.headers.get("location") : null;
            if (!sameOriginOnly || (location == null && response.type !== "opaqueredirect")) {
                return redirects > 0 ? markRedirected(response) : response;
            }
            await response.body?.cancel().catch(() => undefined);
            hop = nextHop(hop, response.status, location, redirects);
        }
    } finally {
        if (timeoutAbortId != null) {
            clearTimeout(timeoutAbortId);
        }
    }
};
