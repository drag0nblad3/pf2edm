#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
VITE_LIVE_DM=1 WAYFINDER_BASE=/ bun run build
touch dist/.live-dm-android
