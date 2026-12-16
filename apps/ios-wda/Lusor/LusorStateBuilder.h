//
//  LusorStateBuilder.h
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//
//  Builds the /state (+ /vision/a11y) response payload in the ios-portal wire
//  format: {a11y_tree, phone_state, device_context}, plus `metrics`
//  (filter, node counts, tree bytes and per-region timing) and,
//  `scroll_areas` (each on-screen scroll container's vertical
//  position, absent when none was read) and `scroll_areas_truncated`;
//  on request (`both`), `a11y_tree_full`. One
//  application snapshot feeds both the a11y_tree text (LusorCompressedTree)
//  and the phone_state hints; device_context carries the screen bounds. On
//  any failure a degraded payload is returned (empty tree + best-effort
//  bounds) instead of an error, matching the ios-portal runner. The one
//  exception is a foreground app that does not answer
//  accessibility requests at all: that is reported, not degraded.
//

#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>

@class LusorReadLog;
@class XCUIApplication;
@protocol FBXCElementSnapshot;

NS_ASSUME_NONNULL_BEGIN

@interface LusorStateBuilder : NSObject

/// {a11y_tree, phone_state, device_context, metrics} payload for the
/// foreground app. `fullTree == NO` applies the actionable filter described
/// in LusorCompressedTree.h; YES returns the full compressed tree. Never
/// raises; degraded payloads on failure. Nil when the foreground
/// app does not respond (`applicationResponds:`), or its tree read ran into
/// its accessibility timeout (`log.lastReadTimedOut`) or could not be bounded
/// by one (`log.lastReadUnbounded`), with `*notResponding`
/// set to that app, so the caller can refuse instead of waiting on its tree.
/// `both` (ignored with `fullTree`) adds `a11y_tree_full`, the
/// complete tree serialised from the same snapshot as `a11y_tree`, and
/// `metrics.both` (with `full_nodes_emitted`, `full_tree_bytes`). Every other
/// field is the default reply's. A degraded payload never carries it.
/// The tree read is recorded as `path` in `log`; with no `log`
/// the payload carries the read's `slow_read` itself (LusorReadLog).
+ (nullable NSDictionary *)buildStatePayloadWithFullTree:(BOOL)fullTree
                                                    both:(BOOL)both
                                                    path:(NSString *)path
                                                     log:(nullable LusorReadLog *)log
                                           notResponding:(XCUIApplication *_Nullable *_Nonnull)notResponding;

/// The same payload built from `snapshot`, a whole-tree read of
/// `app` (readTreeOfApplication:) the caller has just taken, instead of a
/// read of its own: no responsiveness check (the app answered that read) and
/// no tree read. The method above runs instead when `snapshot` is nil, when
/// `app` is no longer the foreground app (bundle id and pid), or when the
/// snapshot holds no window (the guard there waits and reads again).
+ (nullable NSDictionary *)buildStatePayloadWithFullTree:(BOOL)fullTree
                                                    both:(BOOL)both
                                                    path:(NSString *)path
                                                     log:(nullable LusorReadLog *)log
                                                snapshot:(nullable id<FBXCElementSnapshot>)snapshot
                                           ofApplication:(XCUIApplication *)app
                                           notResponding:(XCUIApplication *_Nullable *_Nonnull)notResponding;

/// NO when `app` does not answer one accessibility attribute
/// request within a short timeout (its main thread is busy: a hung app).
/// Every tree read, focus check and frame read of a hung app otherwise waits
/// out XCTest's own accessibility timeout, and the runner serves its routes
/// one at a time on the main queue, so one hung app stalls every route behind
/// it. The short timeout is set for this one request only; the previous one is restored
/// on every path. NO only on positive evidence: AX reports an IPC
/// timeout, the request ran into the short timeout, and the same process is
/// still in the foreground.
/// Anything else answers YES, including when the timeout cannot be read or
/// set (the check is then off). `elapsed`, when given, receives the check's
/// own cost in seconds.
+ (BOOL)applicationResponds:(XCUIApplication *)app elapsed:(nullable NSTimeInterval *)elapsed;

/// The content offset, in points, of the scroll view at
/// `snapshot` (a Table or CollectionView is one itself): one
/// visible-vertical-scroll-area read under the short scroll-read timeout,
/// with the previous accessibility timeout restored. The offset is the
/// visible top fraction times the content height (frame height over the
/// visible span), so content loading below the window does not change it.
/// nil when the span cannot be read or fails the range check.
+ (nullable NSNumber *)contentOffsetOf:(id<FBXCElementSnapshot>)snapshot;

/// The content (points) past the top (`above`, the offset
/// contentOffsetOf: returns) and past the bottom (`below`) of the scroll view
/// at `snapshot`, from the same single read. NO when the span cannot be read.
+ (BOOL)contentPastEdgesOf:(id<FBXCElementSnapshot>)snapshot above:(double *)above below:(double *)below;

/// YES when `below` (contentPastEdgesOf:) is no content, within
/// the tolerance /state's `can_scroll_forward` uses.
+ (BOOL)contentEndsAt:(double)below;

/// The whole screen in points, portrait (SpringBoard's frame), or
/// CGSizeZero before it has been read. Any thread; the first call queues the
/// one read on the main queue, so a later call has it.
@property (class, nonatomic, readonly) CGSize knownScreenPoints;

@end

NS_ASSUME_NONNULL_END
