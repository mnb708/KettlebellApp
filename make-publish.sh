#!/bin/sh
# Builds the site into ./publish (Netlify runs this on every push; see netlify.toml).
# Copies only the app files (not the plan, tests or README), stamps a new cache VERSION
# into sw.js and lists every file for offline use. Also makes kettlebell-publish.zip for
# manual upload to Netlify Drop when zip is available.
set -e
cd "$(dirname "$0")"
rm -rf publish
mkdir publish
cp -R index.html manifest.webmanifest css js icons publish/

VERSION="kb-$(date +%Y%m%d%H%M%S)"
LIST=$(mktemp)
(cd publish && find . -type f ! -name '.*' | sort | sed 's|^\./|  "./|; s|$|",|') > "$LIST"
awk -v version="$VERSION" -v list="$LIST" '
  /^const VERSION = / { print "const VERSION = \x27" version "\x27;"; next }
  /\/\* FILES \*\// { while ((getline line < list) > 0) print line; next }
  { print }
' sw.js > publish/sw.js
rm -f "$LIST"

rm -f kettlebell-publish.zip
if command -v zip >/dev/null 2>&1; then
  (cd publish && zip -qr -X ../kettlebell-publish.zip . -x '.*')
fi
echo "Ready: $(pwd)/publish ($VERSION)"
