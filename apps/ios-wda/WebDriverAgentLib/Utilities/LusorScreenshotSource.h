//
//  LusorScreenshotSource.h
//  Silent capture source for the local capture session.
//
//  Pulls XCTest screenshots in the runner process and feeds them to the
//  shared hardware encoder at the device's native resolution. Nothing here
//  prompts the user, sets UIScreen.isCaptured, or shows a recording
//  indicator; bandwidth is controlled by the encoder's bitrate cap, never by
//  downsampling, because a dimension mismatch on this path costs an
//  un-accelerated resize.
//

#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>

NS_ASSUME_NONNULL_BEGIN

extern NSErrorDomain const LusorScreenshotSourceErrorDomain;

@interface LusorScreenshotSource : NSObject

/**
 @param pipeline Borrowed handle to the Rust capture pipeline. The caller owns
        it and must not destroy it before -stop returns.
 @param fps Upper bound on delivered frames per second.
 @param compressionQuality JPEG quality used for the screenshot transfer, 0..1.
 */
- (instancetype)initWithPipeline:(void *)pipeline
                             fps:(NSUInteger)fps
              compressionQuality:(CGFloat)compressionQuality NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;

/** Takes one frame synchronously to prove the source works, then starts the loop. */
- (BOOL)startWithError:(NSError **)error;

/** Synchronous: once it returns, no further frame reaches the pipeline. */
- (void)stop;

/**
 Nested pause for accessibility work. The XCTest screenshot request
 and the accessibility snapshot share the testmanagerd channel, and a capture
 loop running beside `/state` was measured to triple its latency. Once
 -suspend returns, no capture is in flight and none starts until the matching
 -resume; the loop keeps its cadence and simply skips the frames it would have
 taken. Both are called on the session's queue (main).
 */
- (void)suspend;
- (void)resume;

@property (nonatomic, readonly) NSUInteger deliveredFrameCount;
@property (nonatomic, readonly) NSUInteger failedFrameCount;
/** Native size of the most recently delivered frame, CGSizeZero before the first. */
@property (nonatomic, readonly) CGSize lastFrameSize;

@end

NS_ASSUME_NONNULL_END
