#!/bin/sh
# Puts the icon drawn by test/make_icon_test.dart into the iOS and Android projects.
#   flutter test test/make_icon_test.dart --dart-define=MAKE_ICONS=true
#   sh tool/icons.sh
# Needs only macOS's built-in `sips`.
set -e
cd "$(dirname "$0")/.."
SRC=tool/icon
TMP=$(mktemp -d)

# iOS: App Store icons must have no transparency, so flatten through JPEG first.
sips -s format jpeg -s formatOptions 100 "$SRC/icon.png" --out "$TMP/flat.jpg" >/dev/null
IOS=ios/Runner/Assets.xcassets/AppIcon.appiconset
for spec in 20x20@1x:20 20x20@2x:40 20x20@3x:60 29x29@1x:29 29x29@2x:58 29x29@3x:87 \
            40x40@1x:40 40x40@2x:80 40x40@3x:120 60x60@2x:120 60x60@3x:180 \
            76x76@1x:76 76x76@2x:152 83.5x83.5@2x:167 1024x1024@1x:1024; do
  name=${spec%%:*}; px=${spec##*:}
  sips -s format png -z "$px" "$px" "$TMP/flat.jpg" --out "$IOS/Icon-App-$name.png" >/dev/null
done

# iOS launch image (the launch screen shows it on the night colour).
L=ios/Runner/Assets.xcassets/LaunchImage.imageset
sips -z 160 160 "$SRC/launch.png" --out "$L/LaunchImage.png" >/dev/null
sips -z 320 320 "$SRC/launch.png" --out "$L/LaunchImage@2x.png" >/dev/null
sips -z 480 480 "$SRC/launch.png" --out "$L/LaunchImage@3x.png" >/dev/null

# Android: legacy square icon, adaptive layers (108dp) and the launch mark.
RES=android/app/src/main/res
for d in mdpi:48:108:160 hdpi:72:162:240 xhdpi:96:216:320 xxhdpi:144:324:480 xxxhdpi:192:432:640; do
  dens=$(echo "$d" | cut -d: -f1); legacy=$(echo "$d" | cut -d: -f2); layer=$(echo "$d" | cut -d: -f3); launch=$(echo "$d" | cut -d: -f4)
  mkdir -p "$RES/mipmap-$dens" "$RES/drawable-$dens"
  sips -z "$legacy" "$legacy" "$SRC/icon.png" --out "$RES/mipmap-$dens/ic_launcher.png" >/dev/null
  sips -z "$layer" "$layer" "$SRC/foreground.png" --out "$RES/mipmap-$dens/ic_launcher_foreground.png" >/dev/null
  sips -z "$layer" "$layer" "$SRC/background.png" --out "$RES/mipmap-$dens/ic_launcher_background.png" >/dev/null
  sips -z "$launch" "$launch" "$SRC/launch.png" --out "$RES/drawable-$dens/launch_mark.png" >/dev/null
done
# Web app: home-screen icons for iPhone (apple-touch-icon) and Android/Chrome.
W=web
sips -s format png -z 180 180 "$TMP/flat.jpg" --out "$W/icons/apple-touch-icon.png" >/dev/null
sips -z 192 192 "$SRC/icon.png" --out "$W/icons/Icon-192.png" >/dev/null
sips -z 512 512 "$SRC/icon.png" --out "$W/icons/Icon-512.png" >/dev/null
sips -z 192 192 "$SRC/maskable.png" --out "$W/icons/Icon-maskable-192.png" >/dev/null
sips -z 512 512 "$SRC/maskable.png" --out "$W/icons/Icon-maskable-512.png" >/dev/null
sips -z 48 48 "$SRC/icon.png" --out "$W/favicon.png" >/dev/null
sips -z 240 240 "$SRC/launch.png" --out "$W/icons/launch.png" >/dev/null
rm -rf "$TMP"
echo "Icons updated."
