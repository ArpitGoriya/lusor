#import "LusorBroadcastCommands.h"

#import <QuartzCore/QuartzCore.h>

#import "FBRouteRequest.h"
#import "LusorBroadcastController.h"

@implementation LusorBroadcastCommands

+ (NSArray *)routes
{
  return @[
    [[FBRoute POST:@"/stream/start"].withoutSession
      respondWithTarget:self action:@selector(handleStart:)],
    [[FBRoute POST:@"/stream/stop"].withoutSession
      respondWithTarget:self action:@selector(handleStop:)],
    [[FBRoute GET:@"/stream"].withoutSession
      respondWithTarget:self action:@selector(handleStatus:)],
    [[FBRoute GET:@"/stream/clock"].withoutSession
      respondWithTarget:self action:@selector(handleClock:)],
  ];
}

/**
 The phone's host clock now, in microseconds: the clock both stream sources
 stamp their pictures with, so a client can relate a picture's presentation
 time to its own clock.
 */
+ (id<FBResponsePayload>)handleClock:(FBRouteRequest *)request
{
  (void)request;
  uint64_t hostTimeUs = (uint64_t)(CACurrentMediaTime() * 1000000.0);
  return FBResponseWithObject(@{@"host_time_us": @(hostTimeUs)});
}

+ (id<FBResponsePayload>)handleStart:(FBRouteRequest *)request
{
  NSTimeInterval timeout = [self timeoutFromRequest:request defaultValue:20.0];
  NSArray<NSString *> *confirmButtonLabels = [self confirmButtonLabelsFromRequest:request];
  NSError *error = nil;
  if (![LusorBroadcastController.sharedController startWithTimeout:timeout
                                               confirmButtonLabels:confirmButtonLabels
                                                             error:&error]) {
    if ([error.domain isEqualToString:LusorBroadcastControllerErrorDomain] &&
        error.code == LusorBroadcastControllerErrorUnsupported) {
      return FBResponseWithStatus([FBCommandStatus unsupportedOperationErrorWithMessage:error.localizedDescription traceback:nil]);
    }
    if ([error.domain isEqualToString:LusorBroadcastControllerErrorDomain] &&
        error.code == LusorBroadcastControllerErrorTimeout) {
      return FBResponseWithStatus([FBCommandStatus timeoutErrorWithMessage:error.localizedDescription traceback:nil]);
    }
    return FBResponseWithUnknownError(error);
  }
  return FBResponseWithObject(LusorBroadcastController.sharedController.statusDictionary);
}

+ (id<FBResponsePayload>)handleStop:(FBRouteRequest *)request
{
  NSTimeInterval timeout = [self timeoutFromRequest:request defaultValue:8.0];
  NSArray<NSString *> *confirmButtonLabels = [self confirmButtonLabelsFromRequest:request];
  NSError *error = nil;
  if (![LusorBroadcastController.sharedController stopWithTimeout:timeout
                                              confirmButtonLabels:confirmButtonLabels
                                                            error:&error]) {
    return FBResponseWithStatus([FBCommandStatus timeoutErrorWithMessage:error.localizedDescription traceback:nil]);
  }
  return FBResponseWithObject(LusorBroadcastController.sharedController.statusDictionary);
}

+ (id<FBResponsePayload>)handleStatus:(FBRouteRequest *)request
{
  (void)request;
  return FBResponseWithObject(LusorBroadcastController.sharedController.statusDictionary);
}

+ (NSTimeInterval)timeoutFromRequest:(FBRouteRequest *)request defaultValue:(NSTimeInterval)defaultValue
{
  id value = request.arguments[@"timeout"];
  return [value isKindOfClass:NSNumber.class] && [value doubleValue] > 0
    ? [value doubleValue]
    : defaultValue;
}

+ (nullable NSArray<NSString *> *)confirmButtonLabelsFromRequest:(FBRouteRequest *)request
{
  id value = request.arguments[@"confirm_button_labels"];
  if (![value isKindOfClass:NSArray.class]) {
    return nil;
  }
  NSMutableArray<NSString *> *labels = [NSMutableArray array];
  for (id candidate in (NSArray *)value) {
    if ([candidate isKindOfClass:NSString.class] && [candidate length] > 0) {
      [labels addObject:candidate];
    }
  }
  return labels.count > 0 ? labels.copy : nil;
}

@end
