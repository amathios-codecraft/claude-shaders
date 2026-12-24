#!/usr/bin/env bash
# Starts Claude Desktop on the NVIDIA card. `--check` only says what it would run.
set -euo pipefail

# Started from an icon there is no terminal to read, so it says it on the desktop too.
stop() {
  echo "$1" >&2
  if [[ ! -t 2 ]] && command -v notify-send >/dev/null; then notify-send -a "Claude (NVIDIA)" -i claude-desktop "Claude (NVIDIA)" "$1"; fi
  exit 1
}

node=""
for card in /dev/dri/renderD*; do
  if [[ "$(cat "/sys/class/drm/$(basename "$card")/device/vendor" 2>/dev/null)" == "0x10de" ]]; then
    node="$card"
    break
  fi
done
if [[ -z "$node" ]]; then
  stop "No NVIDIA card found."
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
  stop "Claude is already running. Quit it first, then start this again."
fi
exec "${run[@]}"
