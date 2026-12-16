/**
 * Copyright (c) 2015-present, Facebook, Inc.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

#import "FBRoute.h"
#import "FBRouteRequest-Private.h"

#import <objc/message.h>

#import "FBExceptionHandler.h"
#import "FBResponsePayload.h"

@interface FBRoute ()
@property (nonatomic, copy, readwrite) NSString *verb;
@property (nonatomic, copy, readwrite) NSString *path;
@property (nonatomic, assign, readwrite) BOOL runsOffMainQueue;
@end

@interface FBRoute_TargetAction : FBRoute
@property (nonatomic, strong, readwrite) id target;
@property (nonatomic, assign, readwrite) SEL action;
@end


@implementation FBRoute_TargetAction

- (void)mountRequest:(FBRouteRequest *)request intoResponse:(RouteResponse *)response
{
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wcast-function-type-strict"
  id<FBResponsePayload> (*requestMsgSend)(id, SEL, FBRouteRequest *) = ((id<FBResponsePayload>(*)(id, SEL, FBRouteRequest *))objc_msgSend);
#pragma clang diagnostic pop
  id<FBResponsePayload> payload = requestMsgSend(self.target, self.action, request);
  [payload dispatchWithResponse:response];
}

@end


@interface FBRoute_Sync : FBRoute
@property (nonatomic, copy, readwrite) FBRouteSyncHandler handler;
@end


@implementation FBRoute_Sync

- (void)mountRequest:(FBRouteRequest *)request intoResponse:(RouteResponse *)response
{
  id<FBResponsePayload> payload = self.handler(request);
  [payload dispatchWithResponse:response];
}

@end


@implementation FBRoute

+ (instancetype)withVerb:(NSString *)verb path:(NSString *)path
{
  FBRoute *route = [self new];
  route.verb = verb;
  route.path = path;
  return route;
}

+ (instancetype)OPTIONS:(NSString *)pathPattern
{
  return [self withVerb:@"OPTIONS" path:pathPattern];
}

+ (instancetype)GET:(NSString *)pathPattern
{
  return [self withVerb:@"GET" path:pathPattern];
}

+ (instancetype)POST:(NSString *)pathPattern
{
  return [self withVerb:@"POST" path:pathPattern];
}

+ (instancetype)PUT:(NSString *)pathPattern
{
  return [self withVerb:@"PUT" path:pathPattern];
}

+ (instancetype)DELETE:(NSString *)pathPattern
{
  return [self withVerb:@"DELETE" path:pathPattern];
}

- (instancetype)withoutSession
{
  return self;
}

- (instancetype)withoutMainQueue
{
  self.runsOffMainQueue = YES;
  return self;
}

- (instancetype)respondWithBlock:(FBRouteSyncHandler)handler
{
  FBRoute_Sync *route = [FBRoute_Sync withVerb:self.verb path:self.path];
  route.runsOffMainQueue = self.runsOffMainQueue;
  route.handler = handler;
  return route;
}

- (instancetype)respondWithTarget:(id)target action:(SEL)action
{
  FBRoute_TargetAction *route = [FBRoute_TargetAction withVerb:self.verb path:self.path];
  route.runsOffMainQueue = self.runsOffMainQueue;
  route.target = target;
  route.action = action;
  return route;
}

- (void)mountRequest:(FBRouteRequest *)request intoResponse:(RouteResponse *)response
{
  id<FBResponsePayload> payload = FBResponseWithStatus([FBCommandStatus unknownCommandErrorWithMessage:@"Unhandled route"
                                                                                             traceback:[NSString stringWithFormat:@"%@", NSThread.callStackSymbols]]);
  [payload dispatchWithResponse:response];
}

@end
