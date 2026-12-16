//
//  LusorGestureSynthesizer.m
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//
//  The pointer-action event-record builder below is derived from droidrun's
//  WebDriverAgent fork (fb_mobilerunEventRecordFromActions /
//  fb_performMobilerunActions in XCUIApplication+FBTouchAction,
//  Copyright (c) 2026-present, Droidrun, BSD-style license).
//

#import "LusorGestureSynthesizer.h"

#import <UIKit/UIKit.h>

#import "FBActiveAppDetectionPoint.h"
#import "FBErrorBuilder.h"
#import "FBLogger.h"
#import "FBMacros.h"
#import "FBMathUtils.h"
#import "FBXCAXClientProxy.h"
#import "FBXCElementSnapshot.h"
#import "FBXCTestDaemonsProxy.h"
#import "LusorAgentCommands.h"
#import "XCUIApplication.h"
#import "XCUIDevice.h"
#import "XCPointerEventPath.h"
#import "XCSynthesizedEventRecord.h"
#import "XCTestPrivateSymbols.h"

NSString *const LusorSwipeDirectionUp = @"up";
NSString *const LusorSwipeDirectionDown = @"down";
NSString *const LusorSwipeDirectionLeft = @"left";
NSString *const LusorSwipeDirectionRight = @"right";

/// Fraction of the screen dimension a directional swipe travels.
static const CGFloat LusorSwipeDistanceFraction = 0.4;
/// Touch-down duration of a single tap, in milliseconds.
static const double LusorTapDurationMs = 50.;
/// One move per display frame along a swipe.
static const double LusorSwipeStepMs = 16.;
/// A swipe rests its finger still this long before it moves, as a
/// real finger does. Picker wheels and some lists ignore a touch that moves
/// on its first frame. It is added before the travel, so the requested
/// duration (and the lift speed) is unchanged, and it stays under
/// UIScrollView's ~150 ms content-touch delay so a cell never highlights.
static const double LusorSwipeRestMs = 80.;
/// How far a swipe's catch travels along the swipe, past UIKit's
/// ~10 pt touch slop, so the catch is a pan (never a tap that selects a cell
/// or fires a button), and how soon it gets there; it then rests still, so it
/// lifts with no velocity of its own.
static const CGFloat LusorSwipeCatchNudgePt = 14.;
static const double LusorSwipeCatchNudgeMs = 40.;
/// The end-point check's bounds. On an idle list it takes about
/// 15 ms. On a busy one (Settings › Location Services) every read
/// waits for the app, at XCTest's own accessibility timeout, so one request
/// may take LusorCatchCheckAXTimeout and the check starts no request after
/// LusorCatchCheckBudget; past that it skips the catch ("end check slow").
static const NSTimeInterval LusorCatchCheckAXTimeout = 0.5;
static const NSTimeInterval LusorCatchCheckBudget = 1.0;
/// Gap between consecutive taps of a multi-tap, in milliseconds.
static const double LusorDoubleTapGapMs = 100.;
/// Hold duration of a long press, in milliseconds (ios-portal parity).
static const double LusorLongPressDurationMs = 500.;

/// Why a catch touching down at `point` could do more than stop a
/// list, or nil when it is safe: the element there, or an ancestor up to its
/// list, is a control (a still or nudged touch can fire or toggle it: UIKit's
/// scroll views do not cancel a control's touches), or the point is not in
/// the list (ScrollView/Table/CollectionView) that contains `start`. One
/// element-at-point request, then one single-level snapshot per ancestor.
///
/// A Button inside that list is not a hazard. iOS 26 Settings
/// exposes every row as a Button, so refusing Buttons skipped every catch.
/// A human catch never presses a row: a touch on a decelerating scroll view
/// only stops the scroll and is not delivered to the content. The residual
/// case is a list that already stopped before the catch lands; there the
/// nudge (LusorSwipeCatchNudgePt within LusorSwipeCatchNudgeMs) makes the
/// touch a pan inside UIScrollView's ~150 ms content-touch delay, so the row
/// never receives it. That reasoning needs the list to delay content touches
/// (UIKit's default); a list that turns the delay off could still see a row
/// touch begin. Buttons outside the list (nav bar Back, toolbar, tab bar)
/// still end on "end outside list", and every other control type below is
/// still refused anywhere on the chain up to the list.
static NSString *LusorCatchHazardWithin(CGPoint point, CGPoint start, CFTimeInterval deadline)
{
  static const NSUInteger LusorCatchMaxAncestors = 16;
  CFTimeInterval asked = CACurrentMediaTime();
  id<FBXCAccessibilityElement> element = [FBActiveAppDetectionPoint axElementWithPoint:point];
  NSArray<NSString *> *attributes = FBStandardAttributeNames();
  for (NSUInteger level = 0; nil != element && level < LusorCatchMaxAncestors; level++) {
    if (CACurrentMediaTime() >= deadline) {
      return @"end check slow";
    }
    asked = CACurrentMediaTime();
    id<FBXCElementSnapshot> snapshot = [FBXCAXClientProxy.sharedClient snapshotForElement:element
                                                                               attributes:attributes
                                                                                  inDepth:NO
                                                                                    error:nil];
    if (nil == snapshot) {
      break;
    }
    switch (snapshot.elementType) {
      case XCUIElementTypeSwitch:
      case XCUIElementTypeToggle:
      case XCUIElementTypeSlider:
      case XCUIElementTypeStepper:
      case XCUIElementTypeTextField:
      case XCUIElementTypeSecureTextField:
      case XCUIElementTypeTextView:
      case XCUIElementTypeSearchField:
      case XCUIElementTypeSegmentedControl:
      case XCUIElementTypeLink:
      case XCUIElementTypePicker:
      case XCUIElementTypePickerWheel:
      case XCUIElementTypeDatePicker:
      case XCUIElementTypePageIndicator:
      case XCUIElementTypeMenu:
      case XCUIElementTypeMenuButton:
      case XCUIElementTypePopUpButton:
      case XCUIElementTypeComboBox:
      case XCUIElementTypeColorWell:
      case XCUIElementTypeKey:
        return @"end on control";
      case XCUIElementTypeScrollView:
      case XCUIElementTypeTable:
      case XCUIElementTypeCollectionView:
        return CGRectContainsPoint(snapshot.frame, start) ? nil : @"end outside list";
      case XCUIElementTypeApplication:
      case XCUIElementTypeWindow:
        return @"end outside list";
      default:
        break;
    }
    element = snapshot.parentAccessibilityElement;
  }
  // A request that ran out of time answers nil: slow, not unreadable.
  return CACurrentMediaTime() - asked >= LusorCatchCheckAXTimeout * 0.9 ? @"end check slow" : @"end not readable";
}

/// LusorCatchHazardWithin with each accessibility request bounded
/// by LusorCatchCheckAXTimeout (the previous timeout put back afterwards) and
/// the whole check by LusorCatchCheckBudget. When the timeout cannot be read
/// or set, the check would be unbounded, so it does not run and the catch is
/// skipped ("end check unbounded").
static NSString *LusorCatchHazard(CGPoint point, CGPoint start)
{
  CFTimeInterval deadline = CACurrentMediaTime() + LusorCatchCheckBudget;
  id client = [XCUIDevice.sharedDevice accessibilityInterface];
  id previous = [client respondsToSelector:NSSelectorFromString(@"AXTimeout")] ? [client valueForKey:@"AXTimeout"] : nil;
  FBXCAXClientProxy *proxy = FBXCAXClientProxy.sharedClient;
  if (![previous isKindOfClass:NSNumber.class] || [previous doubleValue] <= 0
      || ![proxy setAXTimeout:LusorCatchCheckAXTimeout error:NULL]) {
    return @"end check unbounded";
  }
  @try {
    return LusorCatchHazardWithin(point, start, deadline);
  } @finally {
    LusorRestoreAXTimeout(previous);
  }
}

@implementation XCUIApplication (LusorGestures)

/// `XCUIApplication.frame` resolves the app first, which reads its
/// whole accessibility tree: seconds on a busy list (Settings › Location
/// Services, 30 s and more once), all before the finger moves. This reads the
/// frame attribute of the app element alone, and falls back to that read when
/// it gives no frame.
- (CGSize)lusor_screenSize
{
  static NSArray<NSString *> *frameAttribute = nil;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    NSString *name = @"XC_kAXXCAttributeFrame";
    frameAttribute = [FBStandardAttributeNames() containsObject:name] ? @[name] : @[];
  });
  CGSize size = CGSizeZero;
  id<FBXCAccessibilityElement> element = self.accessibilityElement;
  if (frameAttribute.count > 0 && nil != element) {
    @try {
      id<FBXCElementSnapshot> snapshot = [FBXCAXClientProxy.sharedClient snapshotForElement:element
                                                                                 attributes:frameAttribute
                                                                                    inDepth:NO
                                                                                      error:nil];
      size = nil == snapshot ? CGSizeZero : snapshot.frame.size;
    } @catch (NSException *exception) {
      [FBLogger logFmt:@"Lusor: app frame read raised %@", exception.name];
    }
  }
  if (size.width <= 0 || size.height <= 0) {
    [FBLogger logFmt:@"Lusor: the app frame attribute gave no size for %@; reading the whole tree (app.frame)", self.bundleID];
    size = self.frame.size;
  }
  return FBAdjustDimensionsForApplication(size, self.interfaceOrientation);
}

- (BOOL)lusor_tapAtPoint:(CGPoint)point
                   count:(NSUInteger)count
               longPress:(BOOL)longPress
                   error:(NSError **)error
{
  XCPointerEventPath *path = [[XCPointerEventPath alloc] initForTouchAtPoint:point offset:0.];
  NSMutableArray<XCPointerEventPath *> *laterTouches = [NSMutableArray array];
  if (longPress) {
    [path liftUpAtOffset:FBMillisToSeconds(LusorLongPressDurationMs)];
  } else {
    // Each tap after the first is a new touch with its own
    // path, as WDA's W3C synthesizer does for each pointerDown. A press after a
    // lift on the same touch path is not a new touch to UIKit, so apps saw one
    // tap. Tap i goes down at i * (tap + gap) ms and lifts one tap later.
    [path liftUpAtOffset:FBMillisToSeconds(LusorTapDurationMs)];
    for (NSUInteger i = 1; i < count; i++) {
      double downMs = i * (LusorTapDurationMs + LusorDoubleTapGapMs);
      XCPointerEventPath *touch = [[XCPointerEventPath alloc] initForTouchAtPoint:point
                                                                           offset:FBMillisToSeconds(downMs)];
      [touch liftUpAtOffset:FBMillisToSeconds(downMs + LusorTapDurationMs)];
      [laterTouches addObject:touch];
    }
  }
  XCSynthesizedEventRecord *eventRecord =
    [[XCSynthesizedEventRecord alloc] initWithName:@"Lusor Tap"
                             interfaceOrientation:self.interfaceOrientation];
  [eventRecord addPointerEventPath:path];
  for (XCPointerEventPath *touch in laterTouches) {
    [eventRecord addPointerEventPath:touch];
  }
  return [FBXCTestDaemonsProxy synthesizeEventWithRecord:eventRecord error:error];
}

- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                   direction:(NSString *)direction
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                       error:(NSError **)error
{
  return [self lusor_swipeFromPoint:point
                          direction:direction
                         durationMs:durationMs
                             holdMs:holdMs
                       catchAfterMs:0.
                        catchHoldMs:0.
                             report:nil
                              error:error];
}

- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                   direction:(NSString *)direction
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                catchAfterMs:(double)catchAfterMs
                 catchHoldMs:(double)catchHoldMs
                      report:(NSMutableDictionary *)report
                       error:(NSError **)error
{
  // The app's frame, oriented: the runner's own `UIScreen` is the legacy
  // 320x480 letterbox, which shortened every swipe.
  CGSize screenSize = [self lusor_screenSize];
  CGFloat dx = 0;
  CGFloat dy = 0;
  if ([direction isEqualToString:LusorSwipeDirectionUp]) {
    dy = -screenSize.height * LusorSwipeDistanceFraction;
  } else if ([direction isEqualToString:LusorSwipeDirectionDown]) {
    dy = screenSize.height * LusorSwipeDistanceFraction;
  } else if ([direction isEqualToString:LusorSwipeDirectionLeft]) {
    dx = -screenSize.width * LusorSwipeDistanceFraction;
  } else if ([direction isEqualToString:LusorSwipeDirectionRight]) {
    dx = screenSize.width * LusorSwipeDistanceFraction;
  } else {
    return [[[FBErrorBuilder builder]
             withDescriptionFormat:@"Unsupported swipe direction '%@'. Supported: up/down/left/right", direction]
            buildError:error];
  }
  return [self lusor_swipeFromPoint:point
                            toPoint:CGPointMake(point.x + dx, point.y + dy)
                         screenSize:screenSize
                            pressMs:LusorSwipeRestMs
                         durationMs:durationMs
                             holdMs:holdMs
                       catchAfterMs:catchAfterMs
                        catchHoldMs:catchHoldMs
                             report:report
                              error:error];
}

- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                     toPoint:(CGPoint)target
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                       error:(NSError **)error
{
  return [self lusor_swipeFromPoint:point
                            toPoint:target
                         durationMs:durationMs
                             holdMs:holdMs
                       catchAfterMs:0.
                        catchHoldMs:0.
                             report:nil
                              error:error];
}

- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                     toPoint:(CGPoint)target
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                catchAfterMs:(double)catchAfterMs
                 catchHoldMs:(double)catchHoldMs
                      report:(NSMutableDictionary *)report
                       error:(NSError **)error
{
  CGSize screenSize = [self lusor_screenSize];
  return [self lusor_swipeFromPoint:point
                            toPoint:target
                         screenSize:screenSize
                            pressMs:LusorSwipeRestMs
                         durationMs:durationMs
                             holdMs:holdMs
                       catchAfterMs:catchAfterMs
                        catchHoldMs:catchHoldMs
                             report:report
                              error:error];
}

- (BOOL)lusor_dragFromPoint:(CGPoint)point
                    toPoint:(CGPoint)target
                    pressMs:(double)pressMs
                 durationMs:(double)durationMs
                     holdMs:(double)holdMs
                      error:(NSError **)error
{
  CGSize screenSize = [self lusor_screenSize];
  return [self lusor_swipeFromPoint:point
                            toPoint:target
                         screenSize:screenSize
                            pressMs:MAX(pressMs, 0.)
                         durationMs:durationMs
                             holdMs:holdMs
                       catchAfterMs:0.
                        catchHoldMs:0.
                             report:nil
                              error:error];
}

- (BOOL)lusor_longPressAtPoint:(CGPoint)point
                    durationMs:(double)durationMs
                         error:(NSError **)error
{
  XCPointerEventPath *path = [[XCPointerEventPath alloc] initForTouchAtPoint:point offset:0.];
  [path liftUpAtOffset:FBMillisToSeconds(MAX(durationMs, LusorTapDurationMs))];
  XCSynthesizedEventRecord *eventRecord =
    [[XCSynthesizedEventRecord alloc] initWithName:@"Lusor Long Press"
                             interfaceOrientation:self.interfaceOrientation];
  [eventRecord addPointerEventPath:path];
  return [FBXCTestDaemonsProxy synthesizeEventWithRecord:eventRecord error:error];
}

/// Every swipe and drag ends here, each having read the app frame once
/// (lusor_screenSize). `pressMs` holds the finger still at the
/// start before moving, in the same record, so iOS sees one held touch (a
/// long-press drag: icon reorder, selection handles). Swipes pass the short
/// LusorSwipeRestMs. A positive `catchHoldMs` adds the
/// catch touch (see the header).
- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                     toPoint:(CGPoint)target
                  screenSize:(CGSize)screenSize
                     pressMs:(double)pressMs
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                catchAfterMs:(double)catchAfterMs
                 catchHoldMs:(double)catchHoldMs
                      report:(NSMutableDictionary *)report
                       error:(NSError **)error
{
  // Clamp the end point into the screen bounds (a swipe that would leave the
  // screen simply travels to the edge).
  CGPoint endPoint = CGPointMake(MIN(MAX(target.x, 0), screenSize.width),
                                 MIN(MAX(target.y, 0), screenSize.height));
  double offsetMs = MAX(durationMs, LusorTapDurationMs);
  if (catchHoldMs > 0.) {
    // Keep the whole gesture inside the client's 8 s swipe deadline.
    double budgetMs = MAX(LusorSwipeCatchGestureMaxMs - pressMs - MAX(catchAfterMs, 0.) - catchHoldMs, LusorTapDurationMs);
    offsetMs = MIN(offsetMs, budgetMs);
    holdMs = MIN(MAX(holdMs, 0.), budgetMs - offsetMs);
  }
  // A move every frame, not one jump to the end. iOS's system
  // gestures (home indicator, app switcher, edge back) ignore a touch that
  // teleports: a two-point path from the bottom edge "swiped" and nothing
  // happened, while the same path in ~16 ms steps went home on hardware.
  double frames = ceil(offsetMs / LusorSwipeStepMs);
  NSUInteger steps = frames > 2. ? (NSUInteger)frames : 2;
  XCPointerEventPath *path = [[XCPointerEventPath alloc] initForTouchAtPoint:point offset:0.];
  for (NSUInteger step = 1; step <= steps; step++) {
    CGFloat progress = (CGFloat)step / (CGFloat)steps;
    CGPoint position = CGPointMake(point.x + (endPoint.x - point.x) * progress,
                                   point.y + (endPoint.y - point.y) * progress);
    [path moveToPoint:position atOffset:FBMillisToSeconds(pressMs + offsetMs * progress)];
  }
  // A hold rests at the end point before lifting (the app switcher).
  [path liftUpAtOffset:FBMillisToSeconds(pressMs + offsetMs + MAX(holdMs, 0.))];
  XCSynthesizedEventRecord *eventRecord =
    [[XCSynthesizedEventRecord alloc] initWithName:@"Lusor Swipe"
                             interfaceOrientation:self.interfaceOrientation];
  [eventRecord addPointerEventPath:path];
  if (![FBXCTestDaemonsProxy synthesizeEventWithRecord:eventRecord error:error]) {
    return NO;
  }
  if (catchHoldMs <= 0.) {
    return YES;
  }
  // The catch is its own record, sent `catchAfterMs` after the
  // swipe's record completes (its lift). A later path in the swipe's record
  // does not wait: on the simulator (iOS 26.3) XCTest delivered it on the
  // lift whatever its offset, also with a touch held across the gap. A
  // failure of this record is reported as the swipe's error, after the swipe
  // itself ran.
  CGFloat dx = endPoint.x - point.x;
  CGFloat dy = endPoint.y - point.y;
  CGFloat length = hypot(dx, dy);
  if (length < 1.) {
    dx = 0.;
    dy = -1.;
    length = 1.;
  }
  CGPoint nudged = CGPointMake(MIN(MAX(endPoint.x + dx / length * LusorSwipeCatchNudgePt, 0), screenSize.width),
                               MIN(MAX(endPoint.y + dy / length * LusorSwipeCatchNudgePt, 0), screenSize.height));
  if (hypot(nudged.x - endPoint.x, nudged.y - endPoint.y) < LusorSwipeCatchNudgePt - 0.5) {
    // An end point at the screen edge: nudge back the other way, still a pan.
    nudged = CGPointMake(MIN(MAX(endPoint.x - dx / length * LusorSwipeCatchNudgePt, 0), screenSize.width),
                         MIN(MAX(endPoint.y - dy / length * LusorSwipeCatchNudgePt, 0), screenSize.height));
  }
  // Hit-test the end point now, as close to the catch as it can
  // be; its cost comes out of the delay.
  CFTimeInterval checkStart = CACurrentMediaTime();
  NSString *hazard = LusorCatchHazard(endPoint, point);
  double checkMs = (CACurrentMediaTime() - checkStart) * 1000.;
  report[@"catch_check_ms"] = @(lround(checkMs));
  if (nil != hazard) {
    report[@"catch_skipped"] = hazard;
    return YES;
  }
  NSString *unrestored = [LusorAgentCommands unrestoredAXTimeoutMessageWithDetail:@"the initial swipe already ran, and the catch touch was not sent"];
  if (nil != unrestored) {
    report[@"catch_skipped"] = @"ax_timeout_unrestored";
    report[@"ax_timeout_unrestored"] = unrestored;
    return [[[FBErrorBuilder builder] withDescription:unrestored] buildError:error];
  }
  double elapsedMs = (CACurrentMediaTime() - checkStart) * 1000.;
  if (catchAfterMs > elapsedMs) {
    [NSThread sleepForTimeInterval:FBMillisToSeconds(catchAfterMs - elapsedMs)];
  }
  XCPointerEventPath *catchTouch = [[XCPointerEventPath alloc] initForTouchAtPoint:endPoint offset:0.];
  double nudgeMs = MIN(LusorSwipeCatchNudgeMs, catchHoldMs / 2.);
  for (NSUInteger step = 1; step <= 3; step++) {
    CGFloat progress = (CGFloat)step / 3.;
    [catchTouch moveToPoint:CGPointMake(endPoint.x + (nudged.x - endPoint.x) * progress,
                                        endPoint.y + (nudged.y - endPoint.y) * progress)
                   atOffset:FBMillisToSeconds(nudgeMs * progress)];
  }
  [catchTouch liftUpAtOffset:FBMillisToSeconds(catchHoldMs)];
  XCSynthesizedEventRecord *catchRecord =
    [[XCSynthesizedEventRecord alloc] initWithName:@"Lusor Swipe Catch"
                             interfaceOrientation:self.interfaceOrientation];
  [catchRecord addPointerEventPath:catchTouch];
  return [FBXCTestDaemonsProxy synthesizeEventWithRecord:catchRecord error:error];
}

#pragma mark - Droidrun-derived pointer action batch

- (BOOL)lusor_point:(CGPoint *)outPoint fromItem:(NSDictionary *)item scale:(CGFloat)scale error:(NSError **)error
{
  id x = item[@"x"];
  id y = item[@"y"];
  if (![x isKindOfClass:NSNumber.class] || ![y isKindOfClass:NSNumber.class]) {
    return [[[FBErrorBuilder builder]
             withDescriptionFormat:@"Action item requires numeric 'x' and 'y': %@", item]
            buildError:error];
  }
  // Coordinates arrive as logical points multiplied by the request's scale;
  // XCPointerEventPath expects logical points, so divide it back out.
  CGFloat s = scale > 0 ? scale : 1.0;
  *outPoint = CGPointMake([x doubleValue] / s, [y doubleValue] / s);
  return YES;
}

- (XCSynthesizedEventRecord *)lusor_eventRecordFromPointerActions:(NSArray *)items scale:(CGFloat)scale error:(NSError **)error
{
  if (![items isKindOfClass:NSArray.class] || 0 == items.count) {
    [[[FBErrorBuilder builder]
      withDescription:@"Pointer actions must be a non-empty array"]
     buildError:error];
    return nil;
  }

  // One touch path per pointerId, each with its own running offset (ms).
  NSMutableDictionary<NSNumber *, XCPointerEventPath *> *paths = [NSMutableDictionary dictionary];
  NSMutableDictionary<NSNumber *, NSNumber *> *offsets = [NSMutableDictionary dictionary];
  NSMutableArray<NSNumber *> *order = [NSMutableArray array];
  // Pointers whose path was just created by a leading pointerMove. That move's
  // initForTouchAtPoint already presses the touch down, so a pointerDown immediately after it is
  // redundant — the W3C synthesizer no-ops that first down and we match it.
  NSMutableSet<NSNumber *> *leadingMovePointers = [NSMutableSet set];

  for (id rawItem in items) {
    if (![rawItem isKindOfClass:NSDictionary.class]) {
      [[[FBErrorBuilder builder]
        withDescriptionFormat:@"Each action item must be an object: %@", rawItem]
       buildError:error];
      return nil;
    }
    NSDictionary *item = (NSDictionary *)rawItem;

    id type = item[@"type"];
    if (![type isKindOfClass:NSString.class]) {
      [[[FBErrorBuilder builder]
        withDescriptionFormat:@"Action item is missing a string 'type': %@", item]
       buildError:error];
      return nil;
    }

    NSNumber *pointerId = [item[@"pointerId"] isKindOfClass:NSNumber.class] ? item[@"pointerId"] : @0;
    double offsetMs = offsets[pointerId] ? offsets[pointerId].doubleValue : 0.0;
    double durationMs = [item[@"duration"] isKindOfClass:NSNumber.class] ? [item[@"duration"] doubleValue] : 0.0;
    XCPointerEventPath *path = paths[pointerId];
    BOOL afterLeadingMove = [leadingMovePointers containsObject:pointerId];

    if ([type isEqualToString:@"pause"]) {
      // No event; only advances this pointer's offset below.
    } else if ([type isEqualToString:@"pointerDown"]) {
      CGPoint point = CGPointZero;
      if (![self lusor_point:&point fromItem:item scale:scale error:error]) {
        return nil;
      }
      if (nil == path) {
        path = [[XCPointerEventPath alloc] initForTouchAtPoint:point offset:FBMillisToSeconds(offsetMs)];
        paths[pointerId] = path;
        [order addObject:pointerId];
      } else if (!afterLeadingMove) {
        [path pressDownAtOffset:FBMillisToSeconds(offsetMs)];
      }
      // else: a leading pointerMove already pressed the touch down; skip the redundant press.
    } else if ([type isEqualToString:@"pointerMove"]) {
      CGPoint point = CGPointZero;
      if (![self lusor_point:&point fromItem:item scale:scale error:error]) {
        return nil;
      }
      if (nil == path) {
        path = [[XCPointerEventPath alloc] initForTouchAtPoint:point offset:FBMillisToSeconds(offsetMs + durationMs)];
        paths[pointerId] = path;
        [order addObject:pointerId];
        [leadingMovePointers addObject:pointerId];
      } else {
        [path moveToPoint:point atOffset:FBMillisToSeconds(offsetMs + durationMs)];
      }
    } else if ([type isEqualToString:@"pointerUp"]) {
      if (nil == path) {
        [[[FBErrorBuilder builder]
          withDescriptionFormat:@"'pointerUp' for pointer %@ has no preceding 'pointerDown'", pointerId]
         buildError:error];
        return nil;
      }
      [path liftUpAtOffset:FBMillisToSeconds(offsetMs)];
    } else {
      [[[FBErrorBuilder builder]
        withDescriptionFormat:@"Unsupported action type '%@'. Supported: pointerDown, pointerMove, pointerUp, pause", type]
       buildError:error];
      return nil;
    }

    // The leading-move window only covers the single item immediately following the move.
    if (afterLeadingMove) {
      [leadingMovePointers removeObject:pointerId];
    }

    offsets[pointerId] = @(offsetMs + durationMs);
  }

  if (0 == paths.count) {
    [[[FBErrorBuilder builder]
      withDescription:@"No pointer events were produced by the actions"]
     buildError:error];
    return nil;
  }

  XCSynthesizedEventRecord *eventRecord =
    [[XCSynthesizedEventRecord alloc] initWithName:@"Lusor Pointer Actions"
                              interfaceOrientation:self.interfaceOrientation];
  for (NSNumber *pointerId in order) {
    [eventRecord addPointerEventPath:paths[pointerId]];
  }
  return eventRecord;
}

- (BOOL)lusor_performPointerActions:(NSArray *)actions scale:(CGFloat)scale error:(NSError **)error
{
  XCSynthesizedEventRecord *eventRecord = [self lusor_eventRecordFromPointerActions:actions scale:scale error:error];
  if (nil == eventRecord) {
    return NO;
  }
  return [FBXCTestDaemonsProxy synthesizeEventWithRecord:eventRecord error:error];
}

@end
