#!/bin/sh
# Copies the booth's last commit from ../prototype into docs/, the folder GitHub Pages publishes.
# Edits not yet committed in ../prototype are left out, so half-finished work never goes live.
# The song is not in git, so it comes from the folder. Run this after each booth commit, then commit and push.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
src="$here/../prototype"
out="$here/docs"
[ -f "$src/audio/clip.m4a" ] || { echo "Missing $src/audio/clip.m4a" >&2; exit 1; }

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
root=$(git -C "$src" rev-parse --show-toplevel)
git -C "$root" archive "HEAD:$(git -C "$src" rev-parse --show-prefix)" index.html style.css src | tar -x -C "$tmp"

rm -rf "$out"
mkdir -p "$out/audio"
cp "$tmp/index.html" "$tmp/style.css" "$out/"
cp "$src/audio/clip.m4a" "$out/audio/"
# The booth's code, without the pages used while designing (comparing effects, the Safari and phone speed checks).
rsync -a --exclude 'call-preview.js' --exclude 'safari-check.js' --exclude 'phone-check.js' --exclude 'photo-preview.js' "$tmp/src/" "$out/src/"
# Serve the files as they are: no Jekyll processing on GitHub's side.
touch "$out/.nojekyll"

rev=$(git -C "$src" rev-parse --short HEAD)
note=""; git -C "$src" diff --quiet HEAD -- . || note=" (uncommitted edits there were left out)"
echo "Built docs/ from the booth's commit $rev$note, $(du -sh "$out" | cut -f1)"
