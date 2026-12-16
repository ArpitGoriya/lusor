//
//  LusorDenylistGate.m
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//

#import "LusorDenylistGate.h"

#import <objc/runtime.h>
#import <objc/message.h>

#import "FBLogger.h"
#import "FBRoute.h"
#import "FBRouteRequest.h"
#import "LusorAgentCommands.h"
#import "RouteResponse.h"

/// Declaration anchor for the swizzled selector (the implementation is the
/// C function below, installed onto the private FBRoute subclasses at +load).
@interface FBRoute (LusorDenylistGateSwizzle)
- (void)lusor_mountRequest:(FBRouteRequest *)request intoResponse:(RouteResponse *)response;
@end

/// The registered-path allowlist. Entries are @"VERB /path/pattern"; path
/// patterns are the literal strings the command classes registered (session
/// variants are prefixed with /session/:sessionID by WDA and therefore never
/// match — sessions are denied by construction).
static NSSet<NSString *> *LusorAllowedRoutes(void)
{
  static NSSet<NSString *> *allowed = nil;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    allowed = [NSSet setWithArray:@[
      // ---- Lusor agent endpoints (adapter contract) ----
      @"POST /gestures/tap",
      @"POST /gestures/swipe",
      @"POST /gestures/longPress",
      @"POST /gestures/drag",
      @"POST /inputs/type",
      @"POST /inputs/secret",
      @"POST /inputs/launch",
      @"POST /inputs/kill",
      @"POST /inputs/key",
      @"POST /inputs/set_value",
      @"GET /vision/screenshot",
      @"POST /vision/screenshot",
      @"GET /vision/a11y",
      @"POST /vision/a11y",
      @"GET /state",
      @"POST /state",
      // ---- List walk on XCUITest's own APIs (prototype) ----
      @"POST /list/rows",
      @"POST /list/open",
      // Brings one row on screen; never taps.
      @"POST /list/scroll_to",
      @"POST /nav/back",
      // ---- The phone's own clock ----
      @"GET /device/clock",
      @"POST /device/clock",
      // ---- Clipboard routes ----
      @"POST /wda/getPasteboard",
      @"POST /wda/setPasteboard",
      // ---- Runtime tuning values, pushed by the bridge ----
      @"POST /driver/settings",
      // ---- Upstream health probe (bridge watchdog) ----
      @"GET /status",
      @"POST /stream/start",
      @"POST /stream/stop",
      @"GET /stream",
      @"GET /stream/clock",
      @"POST /stream/screenshot/start",
      @"POST /stream/screenshot/stop",
      @"GET /stream/screenshot",
    ]];
  });
  return allowed;
}

/// The allowlisted routes that cannot move keyboard focus: reads,
/// plus /inputs/type and /inputs/key, which manage the focus proof themselves
/// (LusorAgentCommands). Every other route drops the proof before and after it runs.
static NSSet<NSString *> *LusorFocusPreservingRoutes(void)
{
  static NSSet<NSString *> *preserving = nil;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    preserving = [NSSet setWithArray:@[
      @"POST /inputs/type",
      @"POST /inputs/key",
      @"GET /vision/screenshot",
      @"POST /vision/screenshot",
      @"GET /vision/a11y",
      @"POST /vision/a11y",
      @"GET /state",
      @"POST /state",
      @"GET /device/clock",
      @"POST /device/clock",
      @"POST /driver/settings",
      @"GET /status",
      @"GET /stream",
      @"GET /stream/clock",
      @"GET /stream/screenshot",
    ]];
  });
  return preserving;
}

/// The allowlisted routes that send no input of their own: the pure
/// reads, plus /list/rows, /list/open and /nav/back, which count their scroll
/// or tap themselves (LusorAgentCommands noteInput), so the snapshot they
/// take after it stays reusable. Every other route counts as an input before and after it runs.
static NSSet<NSString *> *LusorInputFreeRoutes(void)
{
  static NSSet<NSString *> *inputFree = nil;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    inputFree = [NSSet setWithArray:@[
      @"GET /vision/screenshot",
      @"POST /vision/screenshot",
      @"GET /vision/a11y",
      @"POST /vision/a11y",
      @"GET /state",
      @"POST /state",
      @"GET /device/clock",
      @"POST /device/clock",
      @"GET /status",
      @"GET /stream",
      @"GET /stream/clock",
      @"GET /stream/screenshot",
      @"POST /list/rows",
      @"POST /list/open",
      @"POST /nav/back",
    ]];
  });
  return inputFree;
}

static NSSet<NSString *> *LusorActingRoutes(void)
{
  static NSSet<NSString *> *acting = nil;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    acting = [NSSet setWithArray:@[
      @"POST /gestures/tap",
      @"POST /gestures/swipe",
      @"POST /gestures/longPress",
      @"POST /gestures/drag",
      @"POST /inputs/type",
      @"POST /inputs/secret",
      @"POST /inputs/launch",
      @"POST /inputs/kill",
      @"POST /inputs/key",
      @"POST /inputs/set_value",
      @"POST /list/rows",
      @"POST /list/open",
      @"POST /list/scroll_to",
      @"POST /nav/back",
    ]];
  });
  return acting;
}

static BOOL LusorGateInstalled = NO;

@implementation LusorDenylistGate

+ (BOOL)isInstalled
{
  return LusorGateInstalled;
}

+ (BOOL)allowsRequestWithVerb:(NSString *)verb path:(NSString *)path
{
  if (0 == verb.length || 0 == path.length) {
    return NO;
  }
  NSString *key = [NSString stringWithFormat:@"%@ %@", verb, path];
  return [LusorAllowedRoutes() containsObject:key];
}

#pragma mark - Swizzle installation

/// Swizzled -[FBRoute mountRequest:intoResponse:] body: gate first, call the
/// original implementation (which lands on the lusor_ selector after the
/// exchange) only when the route is allowlisted; otherwise answer 403.
static void LusorGatedMountRequest(id self, SEL _cmd, FBRouteRequest *request, RouteResponse *response)
{
  (void)_cmd;
  NSString *verb = nil;
  NSString *path = nil;
  @try {
    verb = [self valueForKey:@"verb"];
    path = [self valueForKey:@"path"];
  } @catch (NSException *exception) {
    [FBLogger logFmt:@"LusorDenylistGate: failed to introspect route, denying: %@", exception.reason];
  }

  if ([LusorDenylistGate allowsRequestWithVerb:verb path:path]) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wcast-function-type-strict"
    void (*originalMsgSend)(id, SEL, FBRouteRequest *, RouteResponse *) =
      ((void (*)(id, SEL, FBRouteRequest *, RouteResponse *))objc_msgSend);
#pragma clang diagnostic pop
    NSString *route = [NSString stringWithFormat:@"%@ %@", verb, path];
    if ([LusorActingRoutes() containsObject:route]) {
      id<FBResponsePayload> refusal = [LusorAgentCommands unrestoredAXTimeoutRefusal];
      if (nil != refusal) {
        [refusal dispatchWithResponse:response];
        return;
      }
    }
    // Before and after, because a route can re-enter while another
    // spins the run loop, so a focus check may run in the middle of this one.
    BOOL changesUI = ![LusorFocusPreservingRoutes() containsObject:route];
    BOOL sendsInput = ![LusorInputFreeRoutes() containsObject:route];
    if (changesUI) {
      [LusorAgentCommands invalidateKeyboardFocusProof];
    }
    if (sendsInput) {
      [LusorAgentCommands noteInput];
    }
    @try {
      originalMsgSend(self, @selector(lusor_mountRequest:intoResponse:), request, response);
    } @finally {
      if (changesUI) {
        [LusorAgentCommands invalidateKeyboardFocusProof];
      }
      if (sendsInput) {
        [LusorAgentCommands noteInput];
      }
    }
    return;
  }

  NSString *message = [NSString stringWithFormat:@"denied_by_policy: %@ %@ is outside the Lusor endpoint allowlist",
                       verb ?: @"?", path ?: request.URL.path ?: @"?"];
  [FBLogger logFmt:@"LusorDenylistGate: 403 %@", message];
  response.statusCode = 403;
  [response setHeader:@"Content-Type" value:@"application/json"];
  NSData *body = [NSJSONSerialization dataWithJSONObject:@{@"error": message}
                                                 options:0
                                                   error:nil];
  [response respondWithData:body];
}

+ (void)load
{
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    // Both private FBRoute subclasses route every command execution through
    // mountRequest:intoResponse: — swizzling both covers the entire surface.
    NSArray<NSString *> *classNames = @[@"FBRoute_TargetAction", @"FBRoute_Sync"];
    NSUInteger installed = 0;
    for (NSString *className in classNames) {
      Class routeClass = objc_getClass(className.UTF8String);
      if (Nil == routeClass) {
        [FBLogger logFmt:@"LusorDenylistGate: WARNING: %@ not found — endpoint gate INCOMPLETE", className];
        continue;
      }
      SEL originalSelector = @selector(mountRequest:intoResponse:);
      SEL swizzledSelector = @selector(lusor_mountRequest:intoResponse:);
      Method originalMethod = class_getInstanceMethod(routeClass, originalSelector);
      if (NULL == originalMethod) {
        [FBLogger logFmt:@"LusorDenylistGate: WARNING: %@ has no mountRequest:intoResponse: — endpoint gate INCOMPLETE", className];
        continue;
      }
      BOOL added = class_addMethod(routeClass,
                                   swizzledSelector,
                                   (IMP)LusorGatedMountRequest,
                                   method_getTypeEncoding(originalMethod));
      if (!added) {
        [FBLogger logFmt:@"LusorDenylistGate: WARNING: could not add swizzled method on %@ — endpoint gate INCOMPLETE", className];
        continue;
      }
      Method swizzledMethod = class_getInstanceMethod(routeClass, swizzledSelector);
      method_exchangeImplementations(originalMethod, swizzledMethod);
      installed += 1;
    }
    LusorGateInstalled = (installed == classNames.count);
    [FBLogger log:@"LusorDenylistGate: endpoint allowlist installed"];
  });
}

@end
