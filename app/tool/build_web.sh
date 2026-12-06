#!/bin/sh
# Builds the app for the web and puts it in the shop at /app, so phones can
# open it in Safari or Chrome and add it to the home screen.
#   sh tool/build_web.sh      (then deploy web/ as usual)
set -e
cd "$(dirname "$0")/.."
flutter build web --release --base-href /app/
rm -rf ../web/public/app
cp -R build/web ../web/public/app
# Source maps are only for debugging.
find ../web/public/app -name '*.map' -delete
echo "Web app copied to web/public/app (served at /app)."
