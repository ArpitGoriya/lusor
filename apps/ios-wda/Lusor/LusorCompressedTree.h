//
//  LusorCompressedTree.h
//  Lusor Driver (agent layer for the WebDriverAgent runner — see README fork notice)
//
//  Compressed accessibility-tree text format. The line grammar follows the
//  ios-portal runner (droidrun/ios-portal, AccessibilityTree.swift
//  by Timo Beckmann, BSD-style license; see ATTRIBUTION in the fork README),
//  which compressed XCUIApplication.debugDescription: one element per line,
//  `Type, {{x, y}, {w, h}}, identifier: '…', label: '…',
//  placeholderValue: '…', value: …`, without memory addresses.
//
//  The text is serialised straight from one element snapshot
//  instead of asking XCTest for debugDescription (a second full tree fetch
//  plus a text round-trip). The one parser of this text, the agent's
//  indexIosTree, numbers every line that carries a `{{x, y}, {w, h}}` frame
//  in order and taps the centre of that frame, so the index list is exactly
//  the framed lines this serialiser returns, whatever the filter.
//

#import <Foundation/Foundation.h>

@protocol FBXCElementSnapshot;

NS_ASSUME_NONNULL_BEGIN

/// A scroll container (ScrollView, Table, CollectionView, WebView)
/// on screen in the walked snapshot.
@interface LusorScrollContainer : NSObject
@property (nonatomic, strong, readonly) id<FBXCElementSnapshot> snapshot;
/// The [N] index this node's line gets in the complete tree (`fullTree`)
/// of the same snapshot: framed lines numbered from 1 in order, as the
/// agent's indexIosTree numbers them.
@property (nonatomic, readonly) NSUInteger treeIndex;
/// The [N] index of its line in the tree this walk returns (the filter
/// asked for), or 0 when that tree has no line for it (the default filter
/// drops most containers). Equals `treeIndex` for the complete tree.
@property (nonatomic, readonly) NSUInteger shownIndex;
/// Points of its frame on the application frame.
@property (nonatomic, readonly) double onScreenArea;
/// The nearest collected container above it in the tree, if any. An
/// element that is not itself a scroll view (a WKWebView) answers its scroll
/// position with that of the scroll view above it, so /state compares them.
@property (nonatomic, weak, readonly, nullable) LusorScrollContainer *scrollAncestor;
@end

/// Output of one serialisation walk. The walk also collects the phone_state
/// hints so /state needs no second pass over the snapshot.
@interface LusorCompressedTreeResult : NSObject

/// Newline-separated tree text (the `a11y_tree` wire value).
@property (nonatomic, copy, readonly) NSString *text;
/// Snapshot nodes visited.
@property (nonatomic, readonly) NSUInteger nodesWalked;
/// Lines written to `text`.
@property (nonatomic, readonly) NSUInteger nodesEmitted;
/// A Keyboard element is present in the snapshot.
@property (nonatomic, readonly) BOOL keyboardVisible;
/// First node in tree order with focus or keyboard focus.
@property (nonatomic, strong, readonly, nullable) id<FBXCElementSnapshot> focusedSnapshot;
/// Where `text` holds the focused node's value (after `value: `),
/// so the caller can put back the value the snapshot cut; NSNotFound when the
/// focused node wrote no value.
@property (nonatomic, readonly) NSRange focusedValueRange;
/// Every on-screen scroll container in tree order, whatever the
/// filter (the default tree drops containers, so /state reads their scroll
/// position from these), up to `LusorScrollContainerCollectMax`.
@property (nonatomic, copy, readonly) NSArray<LusorScrollContainer *> *scrollContainers;

@end

/// The most scroll containers one walk collects.
FOUNDATION_EXPORT const NSUInteger LusorScrollContainerCollectMax;

/// The typed-secret registry behind `/inputs/secret`. It lives in
/// memory only for the life of this runner process; nothing in it is logged,
/// serialised or returned.
///
/// The primary record is the **element** a secret was written into (its
/// accessibility UID, `fb_uid`), recorded before the first character is
/// typed, so a partial write is covered as fully as a complete one. /state
/// renders a tainted element's value as `[secure]` for the rest of the
/// runner's life, whatever it later contains. The typed values are a second
/// layer: any other attribute that echoes one exactly is masked.
///
/// Nothing is ever cleared: not on a new session, not when the field
/// empties, not by eviction. At `LusorSecretRegistryMax` elements or values
/// a new write is refused instead. A runner restart resets it.
FOUNDATION_EXPORT const NSUInteger LusorSecretRegistryMax;

/// Record a write of `value` into the element `uid`. NO, with nothing
/// recorded, when the registry is full; the caller must then refuse the write.
FOUNDATION_EXPORT BOOL LusorRecordSecretWrite(NSString *uid, NSString *value);

/// YES when any element is tainted, so callers only compute UIDs when needed.
FOUNDATION_EXPORT BOOL LusorHasSecretTargets(void);

/// The value /state reports for an element: always `[secure]` for a tainted
/// element, and for a secure text field's content (iOS shows one bullet per
/// character, which would reveal the length); otherwise `value`. `uid` may
/// be nil when no element is tainted.
FOUNDATION_EXPORT NSString *LusorReportedValue(NSString *_Nullable uid,
                                               BOOL secureField,
                                               NSString *value,
                                               NSString *placeholder);

/// A value as a tree line shows it: typed secrets masked, line
/// breaks folded, and `LusorReportedValue` applied.
FOUNDATION_EXPORT NSString *LusorTreeLineValue(NSString *_Nullable uid,
                                               BOOL secureField,
                                               id _Nullable raw,
                                               NSString *placeholder);

/// `raw` (any attribute value) with every recorded typed value replaced by
/// `[secret]`. Applied to the raw attribute, before any normalisation, so a
/// multi-line value still matches.
FOUNDATION_EXPORT id _Nullable LusorMaskTypedSecrets(id _Nullable raw);

@interface LusorCompressedTree : NSObject

/// Serialises `root` (an application snapshot) into the agent wire format.
///
/// `fullTree == NO` (the default /state shape) emits the application line
/// plus every node whose frame is non-empty and intersects the application
/// frame and that is either an interactive type (button, cell, text input,
/// switch, link, icon, key, …) or carries visible text (label, value or
/// placeholder) not already present in the label of its nearest emitted
/// ancestor. Indentation follows emitted depth.
///
/// `fullTree == YES` emits every node except "Other" nodes carrying no
/// identifier, label or placeholder (the ios-portal compression rule), with
/// indentation following snapshot depth.
+ (LusorCompressedTreeResult *)treeFromSnapshot:(id<FBXCElementSnapshot>)root fullTree:(BOOL)fullTree;

@end

NS_ASSUME_NONNULL_END
