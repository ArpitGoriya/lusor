//
//  LusorSettings.m
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//

#import "LusorSettings.h"

#import "FBLogger.h"
#import "FBRoute.h"
#import "FBRouteRequest.h"
#import "LusorResponsePayload.h"

NSString *const LusorSettingSlowReadMs = @"slow_read_ms";
NSString *const LusorSettingExclusionGain = @"exclusion_gain";
NSString *const LusorSettingExclusionCandidates = @"exclusion_candidates";
NSString *const LusorSettingReadBudgetMs = @"read_budget_ms";
NSString *const LusorSettingReadBudgetMarginMs = @"read_budget_margin_ms";
NSString *const LusorSettingDetectionReadMaxMs = @"detection_read_max_ms";
NSString *const LusorSettingSlowCellsBudgetMs = @"slow_cells_budget_ms";
NSString *const LusorSettingListDragPressMs = @"list_drag_press_ms";
NSString *const LusorSettingScrollToDragVelocity = @"scroll_to_drag_velocity";
NSString *const LusorSettingScrollToDragHoldMs = @"scroll_to_drag_hold_ms";
NSString *const LusorSettingScrollToDragShare = @"scroll_to_drag_share";
NSString *const LusorSettingScrollToAXTimeoutMs = @"scroll_to_ax_timeout_ms";
NSString *const LusorSettingScrollToBudgetMs = @"scroll_to_budget_ms";
NSString *const LusorSettingIdleTimeoutDefaultMs = @"idle_timeout_default_ms";
NSString *const LusorSettingSettleMaxMs = @"settle_max_ms";
NSString *const LusorSettingBackSwipeMs = @"back_swipe_ms";
NSString *const LusorSettingTreeReadAXTimeoutMs = @"tree_read_ax_timeout_ms";

/// The largest version a push may carry: every integer up to it is exact in
/// a JSON double.
static const double LusorSettingsVersionMax = 9007199254740992.;

/// {default, min, max} for each numeric key. The defaults are the
/// values the driver used before they could be set; the ranges keep a value
/// inside what the code around it was built for: nothing that lets a read or
/// list call pass the client's 20 s wait for it, no gain above 1, velocities
/// and holds within the /list/rows request bounds.
static NSDictionary<NSString *, NSArray<NSNumber *> *> *LusorSettingsTable(void)
{
  static NSDictionary<NSString *, NSArray<NSNumber *> *> *table;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    // The slow-read threshold keeps its launch override (a simulator reads
    // the same screen several times faster than a phone, so its checks set
    // a lower one); a push still replaces it.
    double slowReadMs = 1000.;
    NSString *raw = NSProcessInfo.processInfo.environment[@"LUSOR_SLOW_READ_MS"];
    if (raw.length > 0 && raw.doubleValue >= 50 && raw.doubleValue <= 60000) {
      slowReadMs = raw.doubleValue;
    }
    table = @{
      // A read longer than this is slow.
      LusorSettingSlowReadMs: @[@(slowReadMs), @50, @60000],
      // A read without an exclusion is kept only at most this share of the
      // slow read's time.
      LusorSettingExclusionGain: @[@0.8, @0.1, @1],
      // One call's read budget and the margin every extra read
      // (candidate, discarded cached read, attribution) ends before it: at
      // most 17 s less at least 1 s, so they end by 16 s, 4 s inside
      // the client's 20 s wait. The slowest standard read detection still
      // tries needs no tighter cap: its candidate read must also end inside
      // the budget, or it is not made.
      LusorSettingReadBudgetMs: @[@15000, @1000, @17000],
      LusorSettingReadBudgetMarginMs: @[@1000, @1000, @5000],
      LusorSettingDetectionReadMaxMs: @[@4000, @0, @15000],
      LusorSettingSlowCellsBudgetMs: @[@1000, @0, @5000],
      // How long a /list/rows velocity drag presses before it
      // travels (its travel and hold are the request's, within their bounds).
      LusorSettingListDragPressMs: @[@50, @0, @500],
      // /list/scroll_to: drag speed (points/s), the hold after each
      // drag, the share of the shown list one drag moves at most, the
      // accessibility timeout of its scroll action and the whole call's
      // budget, from its start, reads included (at most 15 s, so
      // with a read overrunning its reserve it stays inside the client's 20 s
      // wait). No read, scroll action, drag or idle wait starts unless it and
      // the final read fit; each drag is shortened to fit (LusorDragRowIntoView).
      LusorSettingScrollToDragVelocity: @[@600, @50, @4000],
      LusorSettingScrollToDragHoldMs: @[@300, @0, @2000],
      LusorSettingScrollToDragShare: @[@0.6, @0.1, @1],
      LusorSettingScrollToAXTimeoutMs: @[@3000, @100, @5000],
      LusorSettingScrollToBudgetMs: @[@15000, @1000, @15000],
      // /list/open, /nav/back: the idle wait when a call names none (the
      // request's own ceiling), and the longest settle after it, which comes
      // on top of the idle wait and so can only be lowered.
      LusorSettingIdleTimeoutDefaultMs: @[@3000, @100, @15000],
      LusorSettingSettleMaxMs: @[@1500, @0, @1500],
      // The edge swipe of the back key (at most the longest swipe hold).
      LusorSettingBackSwipeMs: @[@300, @50, @2000],
      // The accessibility timeout of one whole-tree read (/state, /vision/a11y and the
      // list routes' reads). XCTest can make a second request after one that timed out,
      // so a read that never answers ends within about twice this, inside the client's 20 s wait.
      LusorSettingTreeReadAXTimeoutMs: @[@4000, @1000, @5000],
    };
    [FBLogger logFmt:@"Lusor: slow-read threshold %.0f ms", slowReadMs];
  });
  return table;
}

/// The values a push set (nil = all defaults) and its version. Main queue,
/// like every route; the lock only makes a stray reader safe.
static NSDictionary<NSString *, id> *LusorPushedValues = nil;
static long long LusorPushedVersion = 0;
static NSUInteger LusorGeneration = 0;

double LusorSettingValue(NSString *key)
{
  NSArray<NSNumber *> *spec = LusorSettingsTable()[key];
  NSCAssert(nil != spec, @"unknown Lusor setting %@", key);
  @synchronized (LusorSettings.class) {
    NSNumber *pushed = LusorPushedValues[key];
    return (pushed ?: spec[0]).doubleValue;
  }
}

/// The accessibility attributes (XC_kAXXCAttribute<name>) an exclusion may
/// leave out: the standard attributes no Lusor code reads, directly or through
/// a snapshot property it uses. Label, identifier, value, placeholder, frame,
/// element type, traits, focus and the parent links are never on it.
static NSArray<NSString *> *LusorExcludableAttributes(void)
{
  return @[@"UserTestingElements", @"IsUserInteractionEnabled", @"SystemAutomationProperties",
           @"WindowContextId", @"HorizontalSizeClass", @"VerticalSizeClass",
           @"BannerIsStickyAttribute", @"WindowDisplayId", @"URL", @"ViewControllerTitle",
           @"ViewControllerClassName", @"AutomationType", @"ElementBaseType"];
}

/// The most exclusions a slow screen tries: each costs a read.
static const NSUInteger LusorExclusionCandidatesMax = 4;

NSArray<NSArray<NSString *> *> *LusorSettingExclusionCandidateNames(void)
{
  @synchronized (LusorSettings.class) {
    NSArray *pushed = LusorPushedValues[LusorSettingExclusionCandidates];
    // The wide exclusion first, then UserTestingElements alone.
    return pushed ?: @[LusorExcludableAttributes(), @[@"UserTestingElements"]];
  }
}

/// nil when `value` is a valid exclusion candidate list, else why not.
static NSString *_Nullable LusorCandidatesRefusal(id value)
{
  NSString *shape = [NSString stringWithFormat:@"invalid_param: %@ must be up to %lu lists, each of 1 to %lu distinct names of %@",
                     LusorSettingExclusionCandidates, (unsigned long)LusorExclusionCandidatesMax,
                     (unsigned long)LusorExcludableAttributes().count,
                     [LusorExcludableAttributes() componentsJoinedByString:@", "]];
  if (![value isKindOfClass:NSArray.class] || [value count] > LusorExclusionCandidatesMax) {
    return shape;
  }
  NSSet *allowed = [NSSet setWithArray:LusorExcludableAttributes()];
  for (id candidate in value) {
    if (![candidate isKindOfClass:NSArray.class] || 0 == [candidate count]
        || [NSSet setWithArray:candidate].count != [candidate count]) {
      return shape;
    }
    for (id name in candidate) {
      if (![name isKindOfClass:NSString.class] || ![allowed containsObject:name]) {
        return shape;
      }
    }
  }
  return nil;
}

NSUInteger LusorSettingsGeneration(void)
{
  @synchronized (LusorSettings.class) {
    return LusorGeneration;
  }
}

/// JSON `true`/`false` arrive as NSNumber too; they are not numbers here.
static BOOL LusorIsNumber(id value)
{
  return [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) != CFBooleanGetTypeID()
    && isfinite([value doubleValue]);
}

static NSString *LusorFormat(double value)
{
  return [NSString stringWithFormat:@"%g", value];
}

@implementation LusorSettings

+ (NSArray *)routes
{
  return @[
    [[FBRoute POST:@"/driver/settings"].withoutSession respondWithTarget:self action:@selector(handleSetSettings:)],
  ];
}

+ (NSDictionary *)activeSettings
{
  NSMutableDictionary *values = [NSMutableDictionary dictionary];
  for (NSString *key in LusorSettingsTable()) {
    values[key] = @(LusorSettingValue(key));
  }
  values[LusorSettingExclusionCandidates] = LusorSettingExclusionCandidateNames();
  @synchronized (LusorSettings.class) {
    return @{@"version": @(LusorPushedVersion), @"values": values.copy};
  }
}

+ (id<FBResponsePayload>)handleSetSettings:(FBRouteRequest *)request
{
  NSDictionary *body = request.arguments;
  for (NSString *field in body) {
    if (![@[@"version", @"values"] containsObject:field]) {
      return [LusorJSONPayload errorWithMessage:[NSString stringWithFormat:@"invalid_param: unknown field '%@'", field]
                                     statusCode:400];
    }
  }
  id version = body[@"version"];
  if (!LusorIsNumber(version) || [version doubleValue] < 1 || [version doubleValue] > LusorSettingsVersionMax
      || floor([version doubleValue]) != [version doubleValue]) {
    return [LusorJSONPayload errorWithMessage:@"invalid_param: version must be an integer of at least 1" statusCode:400];
  }
  id values = body[@"values"];
  if (![values isKindOfClass:NSDictionary.class]) {
    return [LusorJSONPayload errorWithMessage:@"invalid_param: values must be an object" statusCode:400];
  }
  NSDictionary<NSString *, NSArray<NSNumber *> *> *table = LusorSettingsTable();
  NSMutableDictionary<NSString *, id> *accepted = [NSMutableDictionary dictionary];
  for (NSString *key in [[values allKeys] sortedArrayUsingSelector:@selector(compare:)]) {
    if ([key isEqualToString:LusorSettingExclusionCandidates]) {
      NSString *refusal = LusorCandidatesRefusal(values[key]);
      if (nil != refusal) {
        return [LusorJSONPayload errorWithMessage:refusal statusCode:400];
      }
      accepted[key] = [values[key] copy];
      continue;
    }
    NSArray<NSNumber *> *spec = table[key];
    if (nil == spec) {
      return [LusorJSONPayload errorWithMessage:[NSString stringWithFormat:@"unknown_setting: %@", key] statusCode:400];
    }
    id value = values[key];
    double min = spec[1].doubleValue;
    double max = spec[2].doubleValue;
    if (!LusorIsNumber(value)) {
      return [LusorJSONPayload errorWithMessage:[NSString stringWithFormat:@"invalid_param: %@ must be a number", key]
                                     statusCode:400];
    }
    if ([value doubleValue] < min || [value doubleValue] > max) {
      return [LusorJSONPayload errorWithMessage:[NSString stringWithFormat:@"out_of_range: %@ must be %@ to %@, got %@",
                                                 key, LusorFormat(min), LusorFormat(max), value]
                                     statusCode:400];
    }
    accepted[key] = @([value doubleValue]);
  }
  @synchronized (LusorSettings.class) {
    if (![accepted isEqualToDictionary:LusorPushedValues ?: @{}]) {
      LusorGeneration += 1;
    }
    LusorPushedValues = accepted.copy;
    LusorPushedVersion = [version longLongValue];
  }
  NSDictionary *active = [self activeSettings];
  [FBLogger logFmt:@"Lusor: settings version %@ applied, %lu set: %@", version, (unsigned long)accepted.count, accepted];
  return [LusorJSONPayload payloadWithObject:active statusCode:200];
}

@end
