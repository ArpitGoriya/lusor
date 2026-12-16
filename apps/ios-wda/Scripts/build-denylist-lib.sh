#!/usr/bin/env bash
#
# build-denylist-lib.sh — cross-compile shared-adb-lib for iOS and stage
# the static archives the Lusor Driver (WDA runner) links against.
#
# MAC ONLY — iOS targets require the Apple SDK. Run once
# before xcodebuild, and again whenever apps/shared-adb-lib changes.
#
# Output layout (consumed by LIBRARY_SEARCH_PATHS in the WebDriverAgentRunner
# target):
#   Lusor/Vendor/shared-adb-lib/device/libshared_adb_lib.a     (aarch64-apple-ios)
#   Lusor/Vendor/shared-adb-lib/simulator/libshared_adb_lib.a  (lipo: aarch64-apple-ios-sim + x86_64-apple-ios)
#
# (Lusor/Vendor/ is gitignored — these are local build artifacts.)

set -euo pipefail

IOS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SHARED_LIB="$(cd "$IOS_DIR/../shared-adb-lib" && pwd)"
OUT="$IOS_DIR/Lusor/Vendor/shared-adb-lib"

TARGETS=(aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios)

echo ">> Installing Rust iOS targets (rustup)"
rustup target add "${TARGETS[@]}"

for target in "${TARGETS[@]}"; do
    echo ">> cargo build --release --target $target"
    cargo build --release --manifest-path "$SHARED_LIB/Cargo.toml" --target "$target"
done

echo ">> Staging archives under $OUT"
mkdir -p "$OUT/device" "$OUT/simulator"

cp "$SHARED_LIB/target/aarch64-apple-ios/release/libshared_adb_lib.a" \
   "$OUT/device/libshared_adb_lib.a"

# A single lipo cannot hold device-arm64 + simulator-arm64 (same arch,
# different platforms), so device and simulator stay in separate dirs and
# only the simulator slice is lipo'd across arm64/x86_64.
lipo -create \
    "$SHARED_LIB/target/aarch64-apple-ios-sim/release/libshared_adb_lib.a" \
    "$SHARED_LIB/target/x86_64-apple-ios/release/libshared_adb_lib.a" \
    -output "$OUT/simulator/libshared_adb_lib.a"

echo ">> Done. Archives:"
lipo -info "$OUT/device/libshared_adb_lib.a"
lipo -info "$OUT/simulator/libshared_adb_lib.a"
echo
echo "# Next:"
echo 'DEVELOPMENT_TEAM="YOUR_APPLE_TEAM_ID"'
echo "xcodebuild build-for-testing \\"
echo "  -project \"$IOS_DIR/WebDriverAgent.xcodeproj\" \\"
echo "  -scheme WebDriverAgentRunner \\"
echo "  -destination 'generic/platform=iOS' \\"
echo "  -skipMacroValidation \\"
echo "  \"DEVELOPMENT_TEAM=\$DEVELOPMENT_TEAM\" \\"
echo "  -allowProvisioningUpdates"
