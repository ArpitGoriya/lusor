#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

extern NSErrorDomain const LusorBroadcastControllerErrorDomain;

typedef NS_ERROR_ENUM(LusorBroadcastControllerErrorDomain, LusorBroadcastControllerError) {
  LusorBroadcastControllerErrorUnsupported = 1,
  LusorBroadcastControllerErrorPresentation = 2,
  LusorBroadcastControllerErrorTimeout = 3,
  /// The Wi-Fi relay to the extension's loopback listener could not bind, so a
  /// broadcast would be unreachable; refused before the picker is presented.
  LusorBroadcastControllerErrorRelay = 4,
};

/**
 ReplayKit broadcast lifecycle, the primary iPhone capture source.

 State convergence: the controller keeps the state its caller last
 asked for (`desired`). A start that times out leaves `desired` idle and opens
 a bounded rollback window: if ReplayKit begins broadcasting late, inside that
 window, the broadcast is stopped again instead of running with no consumer.
 A stop always acts on an active broadcast; one that times out reports
 failure and leaves `desired` idle, so the next stop retries. The window is
 bounded because `UIScreen.isCaptured` is global: outside it a capture is not
 attributable to our start (mirroring, the user's own recording) and is never
 stopped on our behalf.
 */
@interface LusorBroadcastController : NSObject

+ (instancetype)sharedController;

- (BOOL)startWithTimeout:(NSTimeInterval)timeout
     confirmButtonLabels:(nullable NSArray<NSString *> *)confirmButtonLabels
                   error:(NSError **)error;
- (BOOL)stopWithTimeout:(NSTimeInterval)timeout
    confirmButtonLabels:(nullable NSArray<NSString *> *)confirmButtonLabels
                  error:(NSError **)error;
- (NSDictionary<NSString *, id> *)statusDictionary;

@end

NS_ASSUME_NONNULL_END
