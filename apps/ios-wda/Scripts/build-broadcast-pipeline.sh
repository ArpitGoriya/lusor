#!/bin/bash
# Build the Rust static library consumed by the ReplayKit upload extension.
# This script is an Xcode build phase and therefore intentionally supports
# Apple hosts only. ReplayKit upload itself must be verified on a real device.

set -euo pipefail

if [ "$(uname -s)" != "Darwin" ]; then
  echo "error: LusorBroadcastPipeline requires the Apple iOS SDK and must be built on macOS"
  exit 1
fi

ROOT="${SRCROOT:-$(cd "$(dirname "$0")/.." && pwd)}"
CRATE="$ROOT/LusorBroadcastPipeline/Cargo.toml"
PLATFORM="${PLATFORM_NAME:-iphoneos}"
case "$PLATFORM" in
  iphoneos) TARGETS=(aarch64-apple-ios) ;;
  iphonesimulator) TARGETS=(aarch64-apple-ios-sim x86_64-apple-ios) ;;
  *) echo "error: unsupported Apple platform $PLATFORM/${CURRENT_ARCH:-unknown}"; exit 1 ;;
esac

mkdir -p "${DERIVED_FILE_DIR:?Xcode did not provide DERIVED_FILE_DIR}"

PREBUILT="$ROOT/Lusor/Vendor/broadcast-pipeline/device/liblusor_broadcast_pipeline.a"
if [ "$PLATFORM" = "iphoneos" ] && [ -f "$ROOT/../CONTENT_HASH" ] && [ -f "$PREBUILT" ]; then
  cp "$PREBUILT" "$DERIVED_FILE_DIR/liblusor_broadcast_pipeline.a"
  exit 0
fi

if ! command -v cargo >/dev/null 2>&1; then
  echo "error: cargo is required to build LusorBroadcastPipeline"
  exit 1
fi

rustup target add "${TARGETS[@]}" >/dev/null
TARGET_DIR="$(mktemp -d "$DERIVED_FILE_DIR/cargo-target.XXXXXX")"
trap 'rm -rf "$TARGET_DIR"' EXIT
for target in "${TARGETS[@]}"; do
  CARGO_TARGET_DIR="$TARGET_DIR" \
    cargo build --manifest-path "$CRATE" --release --target "$target"
done

if [ "$PLATFORM" = "iphoneos" ]; then
  cp "$TARGET_DIR/aarch64-apple-ios/release/liblusor_broadcast_pipeline.a" \
    "$DERIVED_FILE_DIR/liblusor_broadcast_pipeline.a"
else
  lipo -create \
    "$TARGET_DIR/aarch64-apple-ios-sim/release/liblusor_broadcast_pipeline.a" \
    "$TARGET_DIR/x86_64-apple-ios/release/liblusor_broadcast_pipeline.a" \
    -output "$DERIVED_FILE_DIR/liblusor_broadcast_pipeline.a"
fi
