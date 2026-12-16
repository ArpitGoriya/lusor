//
//  LusorScreenshotStreamCommands.h
//  Control surface for the silent screenshot capture session.
//
//  Registers `POST /stream/screenshot/start`, `POST /stream/screenshot/stop`
//  and `GET /stream/screenshot`. These are isolated from the legacy ReplayKit
//  routes (`POST /stream/start`, `POST /stream/stop`, `GET /stream`), which
//  keep their pre-existing contract and remain served by
//  LusorBroadcastCommands: no route here starts, stops, adopts or observes a
//  ReplayKit broadcast.
//

#import <Foundation/Foundation.h>

#import "FBCommandHandler.h"

NS_ASSUME_NONNULL_BEGIN

@interface LusorScreenshotStreamCommands : NSObject <FBCommandHandler>

@end

NS_ASSUME_NONNULL_END
