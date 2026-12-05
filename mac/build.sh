#!/bin/sh
# Builds dist/Loompa.app. Needs Xcode command line tools on macOS 15+.
#   ./build.sh            signed with SIGN_ID if set, else the first local self-signed identity
#                         found ("Loompa Local Signing", then "Kyo Local Signing"), else ad-hoc.
#                         A stable identity keeps the Screen Recording grant across rebuilds;
#                         ad-hoc builds make macOS ask again every time.
#   ./build.sh install    also quits Loompa, moves the build to /Applications/Loompa.app and opens it.
#   ./build.sh release    universal (Apple silicon + Intel) build, zipped to dist/Loompa.zip for a
#                         GitHub release (the landing page links to releases/latest/download/Loompa.zip).
set -e
cd "$(dirname "$0")"
if [ "$1" = release ]; then
    swift build -c release --arch arm64 --arch x86_64
    BIN="$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)/Loompa"
else
    swift build -c release
    BIN=.build/release/Loompa
fi
APP=dist/Loompa.app
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN" "$APP/Contents/MacOS/Loompa"
cp Info.plist "$APP/Contents/Info.plist"
cp AppIcon.icns Resources/* "$APP/Contents/Resources/"
# Stamp the commit this was built from; the menu shows it next to the version.
COMMIT=$(git rev-parse --short HEAD 2>/dev/null || true)
[ -n "$COMMIT" ] && [ -n "$(git status --porcelain . 2>/dev/null)" ] && COMMIT="$COMMIT+"
[ -n "$COMMIT" ] && /usr/libexec/PlistBuddy -c "Add :LoompaCommit string $COMMIT" "$APP/Contents/Info.plist"
if [ -z "$SIGN_ID" ]; then
    for id in "Loompa Local Signing" "Kyo Local Signing"; do
        if security find-identity -p codesigning | grep -q "\"$id\""; then SIGN_ID="$id"; break; fi
    done
fi
codesign --force --options runtime --entitlements Loompa.entitlements --sign "${SIGN_ID:--}" "$APP"
echo "Signed with ${SIGN_ID:-ad-hoc}"
if [ "$1" = release ]; then
    rm -f dist/Loompa.zip
    ditto -c -k --keepParent "$APP" dist/Loompa.zip
    echo "Built dist/Loompa.zip ($(lipo -archs "$APP/Contents/MacOS/Loompa")), from $COMMIT"
elif [ "$1" = install ]; then
    DEST=/Applications/Loompa.app
    pkill -x Loompa 2>/dev/null || true
    while pgrep -x Loompa >/dev/null; do sleep 0.2; done
    rm -rf "$DEST"
    mv "$APP" "$DEST"
    open "$DEST"
    echo "Installed and opened $DEST"
else
    echo "Built $APP. Run: open $APP (or ./build.sh install to put it in /Applications)"
fi
