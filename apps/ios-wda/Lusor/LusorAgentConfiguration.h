//
//  LusorAgentConfiguration.h
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//
//  The Lusor isolated configuration layer: agent-latency tuning and server
//  hardening hooks, installed entirely from +load — zero edits inside
//  upstream functions. The latency settings preserve the fork behavior
//  documented in the port inventory:
//
//  1. Quiescence default OFF (droidrun: 1-line getter flip in
//     XCUIApplicationProcess+FBQuiescence). Ours: the fb_shouldWaitForQuiescence
//     getter/setter IMPs are replaced with versions backed by OUR associated
//     key, defaulting to NO. Sessions opting back in via the capability still
//     work (the setter stores into our key, the getter honors it).
//  2. waitForIdleTimeout 10s → 0 and animationCoolOffTimeout 2s → 0 (droidrun:
//     two assignment flips in FBConfiguration.resetSessionSettings). Ours:
//     resetSessionSettings is swizzled to re-apply the zeros after the
//     original runs, and they are applied once at install. The session-
//     capability quiescence flip (droidrun's 3rd) is unnecessary here —
//     session creation is 403-gated, so the capability is never consulted.
//  3. The raw RoutingHTTPServer server-key routes (/health, /calibrate,
//     /wda/shutdown) bypass the FBRoute gate — including an unauthenticated
//     remote shutdown. registerServerKeyRouteHandlers is replaced with a bare
//     FBUnknownCommands registration so all three fall through to the gate's
//     403. The bridge health-probes /state; GET /status stays allowlisted.
//

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface LusorAgentConfiguration : NSObject
// All installation happens in +load; no public API.
@end

NS_ASSUME_NONNULL_END
