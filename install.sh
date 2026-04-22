#!/bin/bash
set -e

APP_NAME="BibleVerse"
BUNDLE="$APP_NAME.app"
INSTALL_PATH="/Applications/$BUNDLE"

if [ ! -d "$BUNDLE" ]; then
    echo "Error: $BUNDLE not found. Run ./build.sh first."
    exit 1
fi

echo "Installing to $INSTALL_PATH..."
rm -rf "$INSTALL_PATH"
cp -r "$BUNDLE" "$INSTALL_PATH"

echo "Adding to Login Items..."
osascript << 'EOF'
tell application "System Events"
    set loginItems to get the name of every login item
    if "BibleVerse" is not in loginItems then
        make login item at end with properties {path:"/Applications/BibleVerse.app", hidden:false}
        log "Added BibleVerse to Login Items"
    else
        log "BibleVerse already in Login Items"
    end if
end tell
EOF

echo ""
echo "Installed! Launching now..."
open "$INSTALL_PATH"
echo "Bible Verse will start automatically at login."
