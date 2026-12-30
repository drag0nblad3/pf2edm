#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
VITE_LIVE_DM=1 WAYFINDER_BASE=/ bun run build
# Vite already bundles src/assets/images via import.meta.glob; dist/src/assets is
# only needed by the standalone GitHub Pages Creature Atlas (not shipped in the APK).
rm -rf dist/src/assets
touch dist/.live-dm-android
