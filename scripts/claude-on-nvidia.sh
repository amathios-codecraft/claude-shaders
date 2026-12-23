#!/usr/bin/env bash
# Starts Claude Desktop on the NVIDIA card. `--check` only says what it would run.
set -euo pipefail

node=""
for card in /dev/dri/renderD*; do
  if [[ "$(cat "/sys/class/drm/$(basename "$card")/device/vendor" 2>/dev/null)" == "0x10de" ]]; then
    node="$card"
    break
  fi
done
if [[ -z "$node" ]]; then
  echo "No NVIDIA card found." >&2
  exit 1
fi

run=(claude-desktop "--render-node-override=$node")
export __NV_PRIME_RENDER_OFFLOAD=1
export __GLX_VENDOR_LIBRARY_NAME=nvidia
egl=/usr/share/glvnd/egl_vendor.d/10_nvidia.json
if [[ -f "$egl" ]]; then export __EGL_VENDOR_LIBRARY_FILENAMES="$egl"; fi

if [[ "${1:-}" == "--check" ]]; then
  echo "Would run: ${run[*]}"
  exit 0
fi

# A second start only brings the running app to the front, on the card it has.
if pgrep -x claude-desktop >/dev/null; then
  echo "Claude Desktop is running. Quit it first, then run this again." >&2
  exit 1
fi
exec "${run[@]}"
