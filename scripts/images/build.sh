#!/bin/bash
# Compiles the image tools. They are Swift so they can use CoreGraphics
# directly: sips cannot be trusted for offset crops on this machine, and a
# shell pipeline cannot measure how much of a frame a card fills.
set -eu
cd "$(dirname "$0")"
for t in autocrop croprect inspect grid ogcard sharecard headshot flatten; do
  swiftc -O "$t.swift" -o "$t"
  echo "built $t"
done
