//
//  LusorGestureSynthesizer.h
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//
//  Tap/long-press/swipe synthesis over raw XCPointerEventPath event records
//  (no XCUICoordinate round-trips, no quiescence stalls). The pointer-action
//  record builder is derived from droidrun's WebDriverAgent fork
//  (XCUIApplication+FBTouchAction, fb_mobilerunEventRecordFromActions —
//  BSD-style license; see ATTRIBUTION in the fork README). The clean-room
//  broadcast controller intentionally does not depend on this verb path.
//

#import <XCTest/XCTest.h>

NS_ASSUME_NONNULL_BEGIN

/// Swipe directions accepted by /gestures/swipe (the adapter contract).
extern NSString *const LusorSwipeDirectionUp;
extern NSString *const LusorSwipeDirectionDown;
extern NSString *const LusorSwipeDirectionLeft;
extern NSString *const LusorSwipeDirectionRight;

/// Most taps one /gestures/tap call runs as a single gesture. The
/// Mac bridge's `tap_gestures_ios.count_max` advert (relay.rs
/// `IOS_TAP_COUNT_MAX`) must equal this.
static const NSUInteger LusorTapCountMax = 10;

/// The longest a swipe with a catch may last, rest + travel + hold +
/// catch delay + catch hold, inside the client's 8 s swipe deadline. The
/// client's own cap on a caught swipe must equal this.
static const double LusorSwipeCatchGestureMaxMs = 7000.;

@interface XCUIApplication (LusorGestures)

/// The app's frame size, oriented, read from the app element's
/// frame attribute alone (`XCUIApplication.frame` reads the whole tree first).
/// Every swipe and drag sizes itself with it.
- (CGSize)lusor_screenSize;

/// Tap, multi-tap, or touch-and-hold at a screen point (logical points).
/// `count` 1 = tap, 2 = double tap, up to LusorTapCountMax taps, each its own
/// touch in one event record; `longPress` wins over `count` (0.5s hold,
/// matching the ios-portal runner semantics).
- (BOOL)lusor_tapAtPoint:(CGPoint)point
                   count:(NSUInteger)count
               longPress:(BOOL)longPress
                   error:(NSError **)error;

/// Directional swipe starting at a screen point (logical points). The travel
/// distance is 40% of the relevant screen dimension — a page-style swipe,
/// documented in the endpoint contract. Like every swipe, the
/// finger rests still for a short moment (80 ms) before it travels for
/// `durationMs`, so the gesture lasts that much longer than `durationMs`.
- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                   direction:(NSString *)direction
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                       error:(NSError **)error;

/// Swipe from a screen point to an explicit end point (logical
/// points). The finger follows the straight line between them, clamped to the
/// screen, over `durationMs`, after the same short rest; the direction
/// variant above delegates here.
- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                     toPoint:(CGPoint)target
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                       error:(NSError **)error;

/// The two swipes above plus a catch: a second touch goes down at
/// the swipe's end point `catchAfterMs` after the swipe's record completes
/// (its lift), stopping the list's glide, and lifts `catchHoldMs` later. It
/// travels LusorSwipeCatchNudgePt along the swipe first, so UIKit reads it as
/// a pan and never as a tap. `catchHoldMs` <= 0 is no catch (the plain swipe).
/// With a catch, the whole gesture is clamped to LusorSwipeCatchGestureMaxMs
/// (the hold first, then the travel). Right before the catch, the
/// end point is hit-tested; the catch is skipped, and `report` gets
/// `catch_skipped` ("end on control" / "end outside list" / "end not
/// readable"), when the element there or an ancestor up to its list is a
/// control (a Button inside the list, such as a Settings row, is
/// not), or that list does not also contain the start point. The
/// check is bounded (about 1.5 s at most); one that runs out skips the catch
/// with "end check slow", and one that cannot be bounded (the accessibility
/// timeout cannot be read or set) is not run: "end check unbounded". If the
/// check's accessibility timeout restore fails and remains owed, the catch
/// touch is not sent, the call returns NO with the `ax_timeout_unrestored`
/// error noting that the initial swipe ran, and `report` carries
/// `catch_skipped: "ax_timeout_unrestored"` and `ax_timeout_unrestored`.
/// `report` always gets `catch_check_ms`.
- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                   direction:(NSString *)direction
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                catchAfterMs:(double)catchAfterMs
                 catchHoldMs:(double)catchHoldMs
                      report:(nullable NSMutableDictionary *)report
                       error:(NSError **)error;
- (BOOL)lusor_swipeFromPoint:(CGPoint)point
                     toPoint:(CGPoint)target
                  durationMs:(double)durationMs
                      holdMs:(double)holdMs
                catchAfterMs:(double)catchAfterMs
                 catchHoldMs:(double)catchHoldMs
                      report:(nullable NSMutableDictionary *)report
                       error:(NSError **)error;

/// A long-press drag in one touch. The finger presses at `point`,
/// stays still for `pressMs`, then moves to `target` over `durationMs` and
/// lifts after `holdMs`. One record, so iOS sees a real held finger (icon
/// reorder, text-selection handles), unlike separate swipes.
- (BOOL)lusor_dragFromPoint:(CGPoint)point
                    toPoint:(CGPoint)target
                    pressMs:(double)pressMs
                 durationMs:(double)durationMs
                     holdMs:(double)holdMs
                      error:(NSError **)error;

/// Touch and hold at a point for `durationMs`, then lift.
- (BOOL)lusor_longPressAtPoint:(CGPoint)point
                    durationMs:(double)durationMs
                         error:(NSError **)error;

/// Synthesizes a batch of raw pointer actions. Each item is a dictionary
/// {type: pointerDown|pointerMove|pointerUp|pause, x, y, duration, pointerId}
/// with coordinates in logical points multiplied by `scale` (droidrun-derived).
- (BOOL)lusor_performPointerActions:(NSArray *)actions
                              scale:(CGFloat)scale
                              error:(NSError **)error;

@end

NS_ASSUME_NONNULL_END
