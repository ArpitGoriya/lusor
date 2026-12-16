//
//  LusorCaptureSession.h
//  The silent screenshot capture session (screenshots only).
//
//  Scope, and what this deliberately is not:
//
//    * This session owns ONE capture source — XCTest screenshots encoded to
//      H.264 by the shared pipeline — and exactly three operations on it:
//      start, stop, status. It is served by `/stream/screenshot/*`.
//    * It never presents the ReplayKit picker, never observes or adopts
//      `UIScreen.isCaptured`, and never starts, stops or reverts a broadcast.
//      The legacy ReplayKit control surface (`POST /stream/start`,
//      `POST /stream/stop`, `GET /stream`) is unchanged and remains owned by
//      LusorBroadcastController alone.
//    * Consequently there is no cross-source state machine here and no
//      same-session source switching. Attributed ReplayKit lifecycle and
//      single-session switching are tracked separately; until that
//      exists, the two surfaces are independent by construction.
//
//  Port ownership (the isolation that keeps them independent):
//
//    * The ReplayKit upload extension binds 9300 (video) and 9301 (audio)
//      from its own process, using compiled-in constants it cannot be told to
//      change.
//    * This session binds ONE loopback port — 9302 by default — in the runner
//      process, and no audio listener at all, because the silent source
//      carries no audio. 9300 and 9301 are rejected as overrides.
//    * So a live broadcast and a live screenshot capture never contend for a
//      socket, and stopping one cannot close the other's listener: this
//      session's stop only destroys the pipeline handle it created.
//

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

extern NSErrorDomain const LusorCaptureSessionErrorDomain;

typedef NS_ENUM(NSInteger, LusorCaptureSessionErrorCode) {
  /// The encoder or its loopback listener could not start — including a port
  /// already in use, which fails here rather than displacing whoever holds it.
  LusorCaptureSessionErrorCodePipeline = 1,
  /// The screenshot source could not produce its first frame.
  LusorCaptureSessionErrorCodeSource = 2,
  /// An option was missing a usable value: wrong type, non-integral where an
  /// integer is required, out of range, or a reserved port. Nothing is touched.
  LusorCaptureSessionErrorCodeInvalidOption = 3,
  /// An option that a live session cannot change was given a new value. The
  /// live capture is left exactly as the status reports it.
  LusorCaptureSessionErrorCodeLiveOptionChange = 4,
};

@interface LusorCaptureSession : NSObject

+ (instancetype)sharedSession;

/**
 Starts the silent screenshot capture, or retargets the bitrate of a live one.

 Recognised options, all optional: `fps` (integral 1..30), `bitrate` (integral
 bits per second, 200000..8000000), `video_port` (integral 1024..65535,
 excluding the ReplayKit extension's reserved 9300/9301) and `quality`
 (screenshot JPEG quality, 0.1..1.0).

 Every option is validated **before** anything is started, stopped or
 recorded: a wrong type, a non-integral number, an out-of-range value or a
 reserved port fails with `LusorCaptureSessionErrorCodeInvalidOption` and
 leaves a live capture running with exactly the configuration the status
 reports. Values are never clamped into range, so a rejected port can never
 become a different, reserved one.

 On a live session only `bitrate` may change; it is applied to the running
 encoder without restarting the stream. A different `fps`, `quality` or
 `video_port` is refused with `LusorCaptureSessionErrorCodeLiveOptionChange`,
 because none of them can take effect without tearing the capture down and
 reporting them would describe a capture that is not happening.
 */
- (BOOL)startWithOptions:(nullable NSDictionary<NSString *, id> *)options
                   error:(NSError **)error;

/**
 Stops this session's screenshot capture and releases its listener. Idempotent:
 stopping an idle session succeeds and reports idle.

 It touches nothing else. No ReplayKit call is made, and no listener other than
 the one this session created is closed, so a broadcast running on the
 extension's own ports is unaffected.
 */
- (BOOL)stopWithError:(NSError **)error;

/**
 Brackets accessibility work (`/state`, `/vision/a11y`) so the screenshot
 source never competes with the snapshot for the XCTest channel
 (`/state` measured 2.6→7.8 s with capture running, 1.5–2.7 s without). Nested
 calls are counted. While any bracket is open the source captures nothing,
 and a capture already in flight has finished before -beginAccessibilityWork
 returns. A capture started while a bracket is open pauses after its
 synchronous first frame (routes are serialised on main, so this needs a
 caller that is not a route). The
 ReplayKit broadcast runs in the extension's process and is not affected.
 */
- (void)beginAccessibilityWork;
- (void)endAccessibilityWork;

/** Control-surface state: session id, port, codec parameters, frame counters. */
- (NSDictionary<NSString *, id> *)statusDictionary;

@end

NS_ASSUME_NONNULL_END
