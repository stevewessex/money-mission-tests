#!/bin/sh
# Builds the folder that gets hosted: ONLY the app files. Tests, package files and everything else stay out.
set -eu
rm -rf dist
mkdir dist
cp index.html app.js styles.css sw.js manifest.webmanifest _headers dist/
cp -r icons dist/icons
echo "Built dist/:"
ls -A dist
