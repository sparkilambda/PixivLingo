#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"

if ! command -v rsvg-convert >/dev/null 2>&1; then
  echo "rsvg-convert is required to regenerate icons. Install librsvg." >&2
  exit 1
fi

mkdir -p "$root/public/icon"

rsvg-convert -w 16 -h 16 "$root/assets/icon-16.svg" -o "$root/public/icon/16.png"

for size in 32 48 128; do
  rsvg-convert -w "$size" -h "$size" "$root/assets/icon.svg" -o "$root/public/icon/$size.png"
done
