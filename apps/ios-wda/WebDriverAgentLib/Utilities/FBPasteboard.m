/**
 * Copyright (c) 2015-present, Facebook, Inc.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

#import "FBPasteboard.h"

#import <mach/mach_time.h>
#import "FBErrorBuilder.h"
#import "FBExceptions.h"
#import "FBMacros.h"
#import "FBXCElementSnapshot.h"
#import "FBXCodeCompatibility.h"
#import "XCUIApplication+FBHelpers.h"
#import "XCUIElement+FBUtilities.h"

#define ALERT_TIMEOUT_SEC 30
#define ALERT_CHECK_INTERVAL_SEC 2

static void FBAcceptPasteboardAlert(void)
{
  NSPredicate *predicate = [NSPredicate predicateWithFormat:@"elementType IN %@",
                            @[@(XCUIElementTypeAlert), @(XCUIElementTypeSheet)]];
  XCUIApplication *systemApp;
  NSArray<XCUIElement *> *candidates;
  @try {
    systemApp = XCUIApplication.fb_systemApplication;
    candidates = [[systemApp.fb_query descendantsMatchingType:XCUIElementTypeAny]
                 matchingPredicate:predicate].allElementsBoundByAccessibilityElement;
  } @catch (NSException *exception) {
    (void)exception;
    return;
  }
  XCUIElement *alertElement = nil;
  for (XCUIElement *candidate in candidates) {
    if (candidate.elementType == XCUIElementTypeAlert) {
      alertElement = candidate;
      break;
    }
    if (candidate.elementType == XCUIElementTypeSheet && nil == alertElement) {
      alertElement = candidate;
    }
  }
  if (nil == alertElement) {
    return;
  }
  XCUIElement *acceptButton = nil;
  if (@available(iOS 18.0, *)) {
    id<FBXCElementSnapshot> snapshot = alertElement.fb_cachedSnapshot ?: [alertElement fb_customSnapshot];
    NSMutableArray<id<FBXCElementSnapshot>> *buttons = [NSMutableArray array];
    [snapshot enumerateDescendantsUsingBlock:^(id<FBXCElementSnapshot> descendant) {
      if (descendant.elementType == XCUIElementTypeButton) {
        [buttons addObject:descendant];
      }
    }];
    id<FBXCElementSnapshot> chosen = alertElement.elementType == XCUIElementTypeAlert
      ? buttons.lastObject
      : buttons.firstObject;
    if (nil != chosen) {
      acceptButton = [XCUIApplication fb_elementForSnapshot:chosen underElement:alertElement];
    }
  } else {
    NSArray<XCUIElement *> *buttons = [[alertElement.fb_query descendantsMatchingType:XCUIElementTypeButton]
                                       allElementsBoundByIndex];
    acceptButton = alertElement.elementType == XCUIElementTypeAlert ? buttons.lastObject : buttons.firstObject;
  }
  if (nil == acceptButton) {
    @throw [NSException exceptionWithName:FBAlertActionFailedException
                                   reason:[NSString stringWithFormat:@"Failed to find accept button for alert: %@", alertElement]
                                 userInfo:nil];
  }
  [acceptButton tap];
}

#if !TARGET_OS_TV && !TARGET_OS_WATCH
@implementation FBPasteboard

+ (BOOL)setData:(NSData *)data forType:(NSString *)type error:(NSError **)error
{
  UIPasteboard *pb = UIPasteboard.generalPasteboard;
  if ([type.lowercaseString isEqualToString:@"plaintext"]) {
    pb.string = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
  } else if ([type.lowercaseString isEqualToString:@"image"]) {
    UIImage *image = [UIImage imageWithData:data];
    if (nil == image) {
      NSString *description = @"No image can be parsed from the given pasteboard data";
      if (error) {
        *error = [[FBErrorBuilder.builder withDescription:description] build];
      }
      return NO;
    }
    pb.image = image;
  } else if ([type.lowercaseString isEqualToString:@"url"]) {
    NSString *urlString = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    NSURL *url = [[NSURL alloc] initWithString:urlString];
    if (nil == url) {
      NSString *description = @"No URL can be parsed from the given pasteboard data";
      if (error) {
        *error = [[FBErrorBuilder.builder withDescription:description] build];
      }
      return NO;
    }
    pb.URL = url;
  } else {
    NSString *description = [NSString stringWithFormat:@"Unsupported content type: %@", type];
    if (error) {
      *error = [[FBErrorBuilder.builder withDescription:description] build];
    }
    return NO;
  }
  return YES;
}

+ (nullable id)pasteboardContentForItem:(NSString *)item
                               instance:(UIPasteboard *)pbInstance
                                timeout:(NSTimeInterval)timeout
                                  error:(NSError **)error
{
  SEL selector = NSSelectorFromString(item);
  NSMethodSignature *methodSignature = [pbInstance methodSignatureForSelector:selector];
  if (nil == methodSignature) {
    NSString *description = [NSString stringWithFormat:@"Cannot retrieve '%@' from a UIPasteboard instance", item];
    if (error) {
      *error = [[FBErrorBuilder.builder withDescription:description] build];
    }
    return nil;
  }
  NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:methodSignature];
  [invocation setSelector:selector];
  [invocation setTarget:pbInstance];
  if (SYSTEM_VERSION_LESS_THAN(@"16.0")) {
    [invocation invoke];
    id __unsafe_unretained result;
    [invocation getReturnValue:&result];
    return result;
  }

  // https://github.com/appium/appium/issues/17392
  __block id pasteboardContent;
  dispatch_queue_t backgroundQueue = dispatch_queue_create("GetPasteboard", NULL);
  __block BOOL didFinishGetPasteboard = NO;
  dispatch_async(backgroundQueue, ^{
    [invocation invoke];
    id __unsafe_unretained result;
    [invocation getReturnValue:&result];
    pasteboardContent = result;
    didFinishGetPasteboard = YES;
  });
  uint64_t timeStarted = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW);
  while (!didFinishGetPasteboard) {
    [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:ALERT_CHECK_INTERVAL_SEC]];
    if (didFinishGetPasteboard) {
      break;
    }

    FBAcceptPasteboardAlert();
    uint64_t timeElapsed = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW) - timeStarted;
    if (timeElapsed / NSEC_PER_SEC > timeout) {
      NSString *description = [NSString stringWithFormat:@"Cannot handle pasteboard alert within %@s timeout", @(timeout)];
      if (error) {
        *error = [[FBErrorBuilder.builder withDescription:description] build];
      }
      return nil;
    }
  }
  return pasteboardContent;
}

+ (NSData *)dataForType:(NSString *)type error:(NSError **)error
{
  UIPasteboard *pb = UIPasteboard.generalPasteboard;
  if ([type.lowercaseString isEqualToString:@"plaintext"]) {
    if (pb.hasStrings) {
      id result = [self.class pasteboardContentForItem:@"strings"
                                              instance:pb
                                               timeout:ALERT_TIMEOUT_SEC
                                                 error:error
      ];
      return nil == result
        ? nil
        : [[(NSArray *)result componentsJoinedByString:@"\n"] dataUsingEncoding:NSUTF8StringEncoding];
    }
  } else if ([type.lowercaseString isEqualToString:@"image"]) {
    if (pb.hasImages) {
      id result = [self.class pasteboardContentForItem:@"image"
                                              instance:pb
                                               timeout:ALERT_TIMEOUT_SEC
                                                 error:error
      ];
      return nil == result ? nil : UIImagePNGRepresentation((UIImage *)result);
    }
  } else if ([type.lowercaseString isEqualToString:@"url"]) {
    if (pb.hasURLs) {
      id result = [self.class pasteboardContentForItem:@"URLs"
                                              instance:pb
                                               timeout:ALERT_TIMEOUT_SEC
                                                 error:error
      ];
      if (nil == result) {
        return nil;
      }
      NSMutableArray<NSString *> *urls = [NSMutableArray array];
      for (NSURL *url in (NSArray *)result) {
        if (nil != url.absoluteString) {
          [urls addObject:(id)url.absoluteString];
        }
      }
      return [[urls componentsJoinedByString:@"\n"] dataUsingEncoding:NSUTF8StringEncoding];
    }
  } else {
    NSString *description = [NSString stringWithFormat:@"Unsupported content type: %@", type];
    if (error) {
      *error = [[FBErrorBuilder.builder withDescription:description] build];
    }
    return nil;
  }
  return [@"" dataUsingEncoding:NSUTF8StringEncoding];
}

@end
#endif
