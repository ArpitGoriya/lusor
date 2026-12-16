//
//  LusorResponsePayload.m
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//

#import "LusorResponsePayload.h"

#import "FBLogger.h"
#import "RouteResponse.h"

@interface LusorJSONPayload ()
@property (nonatomic, strong) id object;
@property (nonatomic, assign) NSInteger statusCode;
@end

@implementation LusorJSONPayload

+ (instancetype)payloadWithObject:(id)object statusCode:(NSInteger)statusCode
{
  LusorJSONPayload *payload = [self new];
  payload.object = object;
  payload.statusCode = statusCode;
  return payload;
}

+ (instancetype)okWithMessage:(NSString *)message
{
  return [self payloadWithObject:@{@"message": message} statusCode:200];
}

+ (instancetype)errorWithMessage:(NSString *)message statusCode:(NSInteger)statusCode
{
  return [self payloadWithObject:@{@"error": message} statusCode:statusCode];
}

- (void)dispatchWithResponse:(RouteResponse *)response
{
  NSError *error = nil;
  NSData *body = [NSJSONSerialization dataWithJSONObject:self.object
                                                 options:0
                                                   error:&error];
  if (nil == body) {
    [FBLogger logFmt:@"Failed to serialize Lusor JSON payload: %@", error];
    response.statusCode = 500;
    [response setHeader:@"Content-Type" value:@"application/json"];
    [response respondWithData:[NSJSONSerialization dataWithJSONObject:@{@"error": @"internal_error: response serialization failed"}
                                                              options:0
                                                                error:nil]];
    return;
  }
  response.statusCode = self.statusCode;
  [response setHeader:@"Content-Type" value:@"application/json"];
  if (self.serverTiming.length > 0) {
    [response setHeader:@"Server-Timing" value:self.serverTiming];
  }
  [response respondWithData:body];
}

@end

@interface LusorRawDataPayload ()
@property (nonatomic, copy) NSData *data;
@property (nonatomic, copy) NSString *contentType;
@end

@implementation LusorRawDataPayload

+ (instancetype)payloadWithData:(NSData *)data contentType:(NSString *)contentType
{
  LusorRawDataPayload *payload = [self new];
  payload.data = data;
  payload.contentType = contentType;
  return payload;
}

- (void)dispatchWithResponse:(RouteResponse *)response
{
  response.statusCode = 200;
  [response setHeader:@"Content-Type" value:self.contentType];
  [response respondWithData:self.data];
}

@end
