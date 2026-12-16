/**
 * Copyright (c) 2015-present, Facebook, Inc.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

#import <XCTest/XCTest.h>

NS_ASSUME_NONNULL_BEGIN

/*! Exception used to notify about application deadlock */
extern NSString *const FBApplicationDeadlockDetectedException;

/*! Exception used to notify about unknown attribute */
extern NSString *const FBElementAttributeUnknownException;

/*! Exception used to notify about invalid argument */
extern NSString *const FBInvalidArgumentException;

/*! Exception used to notify about invisibility of an element while trying to interact with it */
extern NSString *const FBElementNotVisibleException;

/*! Exception used to notify about a timeout */
extern NSString *const FBTimeoutException;

/**
 The exception happends if the cached element does not exist in DOM anymore
 */
extern NSString *const FBStaleElementException;

/*! Exception used to notify about application crash */
extern NSString *const FBApplicationCrashedException;

/*! Exception used to notify about the application is not installed  */
extern NSString *const FBApplicationMissingException;

/*! Exception used to notify about WDA incompatibility with the current platform version */
extern NSString *const FBIncompatibleWdaException;

/*! Exception used to notify that an alert action (e.g. finding a button to tap) could not complete, although the alert itself is present */
extern NSString *const FBAlertActionFailedException;

NS_ASSUME_NONNULL_END
