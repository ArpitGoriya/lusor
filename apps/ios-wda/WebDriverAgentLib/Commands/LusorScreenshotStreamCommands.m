#import "LusorScreenshotStreamCommands.h"

#import "FBRouteRequest.h"
#import "LusorCaptureSession.h"
#import "XCUIApplication.h"
#import "XCUIApplication+FBHelpers.h"

@implementation LusorScreenshotStreamCommands

+ (NSArray *)routes
{
  return @[
    [[FBRoute POST:@"/stream/screenshot/start"].withoutSession
      respondWithTarget:self action:@selector(handleStart:)],
    [[FBRoute POST:@"/stream/screenshot/stop"].withoutSession
      respondWithTarget:self action:@selector(handleStop:)],
    [[FBRoute GET:@"/stream/screenshot"].withoutSession
      respondWithTarget:self action:@selector(handleStatus:)],
  ];
}

/**
 Starts the silent screenshot capture, or retargets a live one's bitrate.

 Nobody is prompted, no recording indicator appears and `UIScreen.isCaptured`
 stays unset. Options: `fps`, `bitrate`, `video_port`, `quality` — all
 validated before anything starts, so a rejected request leaves a live capture
 exactly as `GET /stream/screenshot` reports it.
 */
+ (id<FBResponsePayload>)handleStart:(FBRouteRequest *)request
{
  NSError *error = nil;
  if (![LusorCaptureSession.sharedSession startWithOptions:request.arguments error:&error]) {
    return [self responseForError:error];
  }
  return FBResponseWithObject(LusorCaptureSession.sharedSession.statusDictionary);
}

+ (id<FBResponsePayload>)handleStop:(FBRouteRequest *)request
{
  (void)request;
  NSError *error = nil;
  if (![LusorCaptureSession.sharedSession stopWithError:&error]) {
    return [self responseForError:error];
  }
  return FBResponseWithObject(LusorCaptureSession.sharedSession.statusDictionary);
}

+ (id<FBResponsePayload>)handleStatus:(FBRouteRequest *)request
{
  (void)request;
  NSMutableDictionary *status = [LusorCaptureSession.sharedSession.statusDictionary mutableCopy];
  status[@"display"] = [self displayGeometry];
  return FBResponseWithObject(status.copy);
}

/**
 The space a viewer tap is injected in, so the live viewer can map a
 click on the video to a tap. `width`/`height` are the screen in POINTS at the
 active app's current interface orientation (the coordinates `/gestures/tap`
 takes); `rotation` is the raw quarter-turn int the viewer contract uses
 (0 portrait, 1 = home button on the right, 2 upside down, 3 = home button on
 the left), matching Android's `Surface.ROTATION_*` for the same physical
 turn. Read on demand by the bridge at stream start and on a format change,
 never on the capture path.

 The size is SpringBoard's frame, which always covers the whole screen.
 Nothing in this runner's own process can say it: the runner has
 no launch screen, so iOS gives it the legacy 320x480 letterbox, and that
 covers `UIScreen.bounds` and `nativeBounds` alike (measured on hardware),
 and the active app is the runner itself while a broadcast start presents
 the picker. Orientation is the active app's, or the device's while the
 runner is frontmost. nil when SpringBoard's frame cannot be read; the
 bridge then sends nulls and the viewer stays view-only.
 */
+ (nullable NSDictionary<NSString *, NSNumber *> *)displayGeometry
{
  CGSize panel = XCUIApplication.fb_systemApplication.frame.size;
  CGFloat shortSide = MIN(panel.width, panel.height);
  CGFloat longSide = MAX(panel.width, panel.height);
  if (shortSide <= 0) {
    return nil;
  }
  NSInteger rotation = 0;
  XCUIApplication *application = XCUIApplication.fb_activeApplication;
  NSString *runnerBundleID = NSBundle.mainBundle.bundleIdentifier;
  if (nil != runnerBundleID && [application.bundleID isEqualToString:runnerBundleID]) {
    switch (XCUIDevice.sharedDevice.orientation) {
      case UIDeviceOrientationLandscapeLeft: // home button on the right
        rotation = 1;
        break;
      case UIDeviceOrientationPortraitUpsideDown:
        rotation = 2;
        break;
      case UIDeviceOrientationLandscapeRight: // home button on the left
        rotation = 3;
        break;
      default:
        rotation = 0;
        break;
    }
  } else {
    switch (application.interfaceOrientation) {
      case UIInterfaceOrientationLandscapeRight:
        rotation = 1;
        break;
      case UIInterfaceOrientationPortraitUpsideDown:
        rotation = 2;
        break;
      case UIInterfaceOrientationLandscapeLeft:
        rotation = 3;
        break;
      default:
        rotation = 0;
        break;
    }
  }
  BOOL landscape = (1 == rotation || 3 == rotation);
  return @{
    @"width": @(lround(landscape ? longSide : shortSide)),
    @"height": @(lround(landscape ? shortSide : longSide)),
    @"rotation": @(rotation),
  };
}

+ (id<FBResponsePayload>)responseForError:(NSError *)error
{
  if ([error.domain isEqualToString:LusorCaptureSessionErrorDomain]) {
    // A rejected request is the caller's to fix, not a driver failure: both
    // codes leave the live capture untouched.
    if (LusorCaptureSessionErrorCodeInvalidOption == error.code ||
        LusorCaptureSessionErrorCodeLiveOptionChange == error.code) {
      return FBResponseWithStatus([FBCommandStatus invalidArgumentErrorWithMessage:error.localizedDescription
                                                                         traceback:nil]);
    }
  }
  return FBResponseWithUnknownError(error);
}

@end
