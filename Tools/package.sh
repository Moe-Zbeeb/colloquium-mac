set -eu
cd "$(dirname "$0")/.."
sh build.sh
app=".build/Colloquium Mac.app"
version=$(plutil -extract CFBundleShortVersionString raw -o - "$app/Contents/Info.plist")
name="Colloquium-Mac-$version-$(uname -m)"
stage=$(mktemp -d .build/package.XXXXXXXX)
trap 'rm -rf "$stage"' EXIT
uvx --python 3.12.13 --from "dmgbuild==2.0.0" dmgbuild -s Tools/disk_image.py "Colloquium Mac" "$stage/$name.dmg"
hdiutil verify "$stage/$name.dmg" >/dev/null
(
  mount="$PWD/$stage/mounted"
  mkdir "$mount"
  hdiutil attach -readonly -noautoopen -nobrowse -mountpoint "$mount" "$stage/$name.dmg" >/dev/null
  trap 'hdiutil detach "$mount" >/dev/null' EXIT
  test "$(readlink "$mount/Applications")" = /Applications
  codesign --verify --deep --strict "$mount/Colloquium Mac.app"
  .build/runtime-env/bin/python Tools/Runtime/check.py "$mount/Colloquium Mac.app"
)
ditto -c -k --keepParent --norsrc "$app" "$stage/$name.zip"
ditto -xk "$stage/$name.zip" "$stage/extracted"
codesign --verify --deep --strict "$stage/extracted/Colloquium Mac.app"
.build/runtime-env/bin/python Tools/Runtime/check.py "$stage/extracted/Colloquium Mac.app"
(cd "$stage" && shasum -a 256 "$name.dmg" "$name.zip" > SHA256SUMS)
mkdir -p .build/release
mv "$stage/$name.dmg" "$stage/$name.zip" "$stage/SHA256SUMS" .build/release/
echo "Created .build/release/$name.dmg and .build/release/$name.zip"
