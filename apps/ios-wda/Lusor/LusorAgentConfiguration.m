//
//  LusorAgentConfiguration.m
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//

#import "LusorAgentConfiguration.h"

#import <objc/runtime.h>

#import "FBConfiguration.h"
#import "FBLogger.h"
#import "FBUnknownCommands.h"
#import "FBWebServer.h"
#import "LusorDenylistFFI.h"

// FBWebServer internals referenced by the swizzles below.
@interface FBWebServer (LusorInternals)
- (void)registerRouteHandlers:(NSArray *)commandHandlerClasses;
@end

#pragma mark - 1. Quiescence default OFF (XCUIApplicationProcess)

// Our own associated-object key: the upstream key is file-static in
// XCUIApplicationProcess+FBQuiescence.m and unreachable from here, so the
// replaced setter stores into ours and the replaced getter reads ours.
static char LUSOR_SHOULD_WAIT_FOR_QUIESCENCE_KEY;

static NSNumber *LusorShouldWaitForQuiescence(id self, SEL _cmd)
{
  (void)_cmd;
  id result = objc_getAssociatedObject(self, &LUSOR_SHOULD_WAIT_FOR_QUIESCENCE_KEY);
  if (nil == result) {
    // Fast by default: unconfigured app processes skip the quiescence/idle
    // waits. fb_waitUntilStableWithTimeout still enforces its own wait.
    return @(NO);
  }
  return (NSNumber *)result;
}

static void LusorSetShouldWaitForQuiescence(id self, SEL _cmd, NSNumber *value)
{
  (void)_cmd;
  objc_setAssociatedObject(self, &LUSOR_SHOULD_WAIT_FOR_QUIESCENCE_KEY, value, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

#pragma mark - 2. Idle/animation timeouts zeroed (FBConfiguration)

static void (*LusorOriginalResetSessionSettings)(id, SEL);

static void LusorResetSessionSettings(id self, SEL _cmd)
{
  LusorOriginalResetSessionSettings(self, _cmd);
  // Agent latency: sessions respond as fast as the sessionless endpoints do.
  ((FBConfiguration *)self).waitForIdleTimeout = 0.;
  ((FBConfiguration *)self).animationCoolOffTimeout = 0.;
}

#pragma mark - FBWebServer hardening

static void LusorRegisterServerKeyRouteHandlers(id self, SEL _cmd)
{
  (void)_cmd;
  // Upstream registers RAW RoutingHTTPServer blocks here for /health,
  // /calibrate and /wda/shutdown, which bypass the LusorDenylistGate FBRoute
  // choke point — including an unauthenticated remote shutdown of the
  // server. They are deliberately not registered: the three paths fall
  // through to the FBUnknownCommands catch-all and answer 403
  // denied_by_policy like every other non-allowlisted route. The bridge
  // health-probes /state, and GET /status stays allowlisted for the
  // watchdog; the driver lifecycle is supervised by the bridge, never by
  // network callers. Only the catch-all registration is kept.
  [self registerRouteHandlers:@[FBUnknownCommands.class]];
}

#pragma mark - Installation

@implementation LusorAgentConfiguration

+ (void)load
{
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    // ---- 1. quiescence default off ----
    Class processClass = objc_getClass("XCUIApplicationProcess");
    Method getter = class_getInstanceMethod(processClass, sel_registerName("fb_shouldWaitForQuiescence"));
    Method setter = class_getInstanceMethod(processClass, sel_registerName("setFb_shouldWaitForQuiescence:"));
    if (NULL != getter && NULL != setter) {
      method_setImplementation(getter, (IMP)LusorShouldWaitForQuiescence);
      method_setImplementation(setter, (IMP)LusorSetShouldWaitForQuiescence);
    } else {
      [FBLogger log:@"LusorAgentConfiguration: WARNING: quiescence accessors not found — default wait behavior unchanged"];
    }

    // ---- 2. idle/animation timeouts ----
    Method resetSessionSettings = class_getInstanceMethod(FBConfiguration.class, @selector(resetSessionSettings));
    if (NULL != resetSessionSettings) {
      LusorOriginalResetSessionSettings = (void (*)(id, SEL))method_setImplementation(resetSessionSettings, (IMP)LusorResetSessionSettings);
    } else {
      [FBLogger log:@"LusorAgentConfiguration: WARNING: resetSessionSettings not found — idle timeouts unchanged"];
    }
    // Apply immediately for the process lifetime (covers the init-time reset).
    FBConfiguration.sharedInstance.waitForIdleTimeout = 0.;
    FBConfiguration.sharedInstance.animationCoolOffTimeout = 0.;

    // ---- web server hardening ----
    Class webServerClass = objc_getClass("FBWebServer");
    Method registerServerKeyRoutes = class_getInstanceMethod(webServerClass, sel_registerName("registerServerKeyRouteHandlers"));
    if (NULL != registerServerKeyRoutes) {
      method_setImplementation(registerServerKeyRoutes, (IMP)LusorRegisterServerKeyRouteHandlers);
    } else {
      [FBLogger log:@"LusorAgentConfiguration: WARNING: registerServerKeyRouteHandlers not found — raw /health, /calibrate, /wda/shutdown routes UNGATED"];
    }

    [FBLogger logFmt:@"Lusor agent layer active (denylist lib %@)", LusorDenylistFFI.libraryVersion];
  });
}

@end
