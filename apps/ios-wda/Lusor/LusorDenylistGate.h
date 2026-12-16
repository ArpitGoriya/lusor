//
//  LusorDenylistGate.h
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//
//  Endpoint allowlist gate for the whole HTTP surface. Every routed request
//  in WDA passes through -[FBRoute mountRequest:intoResponse:] (both private
//  subclasses, FBRoute_TargetAction and FBRoute_Sync); this gate swizzles
//  that single choke point at +load and positively defines what may execute:
//
//    • the Lusor agent endpoints (the adapter contract)
//    • GET /status (the bridge watchdog uses it)
//    • the ReplayKit broadcast and screenshot capture control endpoints
//      (`/stream/*`)
//
//  EVERYTHING else answers HTTP 403 — including the WebDriver session-
//  management surface (/session, /session/:id/*), execute-style /wda/* and
//  element routes, and the /* catch-alls.
//
//  This is the WDA-surface port of the ios-portal Dispatcher + FFI pattern:
//  there, payload verbs were gated before XCUITest dispatch (that half lives
//  in LusorAgentCommands / LusorDenylistFFI); here, the route surface itself
//  is allowlisted.
//

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface LusorDenylistGate : NSObject

/// YES when the (verb, registered-path-pattern) pair is in the allowlist.
/// Fail closed: nil/empty components are denied.
+ (BOOL)allowsRequestWithVerb:(nullable NSString *)verb path:(nullable NSString *)path;

/// YES once the gate wraps every route (both FBRoute subclasses),
/// so every route that can change the UI drops the keyboard-focus proof.
+ (BOOL)isInstalled;

@end

NS_ASSUME_NONNULL_END
