set -eu
cd "$(dirname "$0")"
case "$#" in
  0) mode=release ;;
  1) mode=$1 ;;
  *) echo "Usage: sh build.sh [test]" >&2; exit 2 ;;
esac
case "$mode" in
  release) bundle=".build/Colloquium Mac.app"; set -- ;;
  test) bundle=".build/Colloquium Tests.app"; set -- -DTEST Tools/Smoke.swift ;;
  *) echo "Usage: sh build.sh [test]" >&2; exit 2 ;;
esac
contents="$bundle/Contents"
resources="$contents/Resources"
mkdir -p "$contents/MacOS" "$resources"
cp Info.plist "$contents/Info.plist"
if [ "$mode" = test ]; then
  plutil -replace CFBundleIdentifier -string io.github.moe-zbeeb.colloquium-mac.tests "$contents/Info.plist"
  plutil -remove CFBundleDocumentTypes "$contents/Info.plist"
  plutil -remove UTExportedTypeDeclarations "$contents/Info.plist"
fi
plutil -lint "$contents/Info.plist"
cp Artwork/AppIcon.icns "$resources/AppIcon.icns"
sips -Z 96 Artwork/AppIcon.png --out "$resources/Badge.png" >/dev/null
python3 Tools/prepare.py "$resources"
swiftc -j 1 -swift-version 5 -target "$(uname -m)-apple-macosx14.0" \
  -O -whole-module-optimization -file-prefix-map "$PWD"=. \
  -framework AppKit -framework WebKit Sources/*.swift "$@" \
  -o "$contents/MacOS/Colloquium"
codesign --force --sign - --identifier "$(plutil -extract CFBundleIdentifier raw -o - "$contents/Info.plist")" "$bundle"
codesign --verify --strict "$bundle"
echo "Built $bundle"
if [ "$mode" = test ]; then
  mkdir -p .build/QA
  TEST_OUTPUT="$PWD/.build/QA" "$contents/MacOS/Colloquium"
fi
