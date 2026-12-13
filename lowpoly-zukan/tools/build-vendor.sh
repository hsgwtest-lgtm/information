#!/bin/sh
# Rebuild the bundled libraries:
#   vendor/vendor.js  three.js + OrbitControls + GLTFExporter + meshoptimizer simplifier
#   vendor/extra.js   cannon-es + quickhull3d + gifenc (loaded only for the BOX view / GIF maker)
# Usage: sh tools/build-vendor.sh   (run from lowpoly-zukan/, needs node + npm)
set -e
cd "$(dirname "$0")"
WORK=$(mktemp -d)
cp vendor-entry.js extra-entry.js "$WORK/"
cd "$WORK"
npm init -y >/dev/null
npm i --silent three@0.180.0 meshoptimizer@1.3.0 cannon-es@0.20.0 quickhull3d@3.1.2 gifenc@1.0.3 esbuild@0.28.2
npx esbuild vendor-entry.js --bundle --format=esm --minify --legal-comments=eof \
  --outfile="$OLDPWD/../vendor/vendor.js"
npx esbuild extra-entry.js --bundle --format=esm --minify --legal-comments=eof \
  --outfile="$OLDPWD/../vendor/extra.js"
echo "done"
