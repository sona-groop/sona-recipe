#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Builds the Linux download for a release: dist/SonaRecipe-Linux.tar.gz
# and dist/SonaRecipe-Linux-Installer.sh.
#   bash scripts/make-linux-download.sh [TAG]     (default: the newest tag)
# The download holds the app's code from TAG, with the Linux installer
# scripts from the current branch. The starter "sona-recipe" at the top runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG=${1:-$(git describe --tags --abbrev=0)}
OUT=dist; mkdir -p "$OUT"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
git archive --prefix=SonaRecipe/ "$TAG" | tar x -C "$W"
mkdir -p "$W/SonaRecipe/scripts"
cp scripts/build-linux.sh scripts/linux-installer.sh scripts/make-linux-download.sh "$W/SonaRecipe/scripts/"
cp sona-recipe "$W/SonaRecipe/sona-recipe"
# Only the starter and the .sh scripts may be marked as programs.
find "$W/SonaRecipe" -type f ! -name '*.sh' -exec chmod a-x {} +
chmod +x "$W/SonaRecipe/sona-recipe" "$W/SonaRecipe"/scripts/*.sh
tar czf "$OUT/SonaRecipe-Linux.tar.gz" --owner=0 --group=0 --sort=name -C "$W" SonaRecipe
cp scripts/linux-installer.sh "$OUT/SonaRecipe-Linux-Installer.sh"
echo "Made $OUT/SonaRecipe-Linux.tar.gz and $OUT/SonaRecipe-Linux-Installer.sh from $TAG."
