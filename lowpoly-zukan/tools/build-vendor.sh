#!/bin/sh
# Rebuild vendor/vendor.js (three.js + OrbitControls + GLTFExporter + meshoptimizer simplifier).
# Usage: sh tools/build-vendor.sh   (run from lowpoly-zukan/, needs node + npm)
set -e
cd "$(dirname "$0")"
WORK=$(mktemp -d)
cp vendor-entry.js "$WORK/"
cd "$WORK"
npm init -y >/dev/null
npm i --silent three@0.180.0 meshoptimizer@1.3.0 esbuild@0.28.2
npx esbuild vendor-entry.js --bundle --format=esm --minify --legal-comments=eof \
  --outfile="$OLDPWD/../vendor/vendor.js"
echo "done"
