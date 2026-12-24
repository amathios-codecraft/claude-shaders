#!/usr/bin/env bash
# Starts Claude Desktop on the NVIDIA card. `--check` only says what it would run.
set -euo pipefail

# Started from an icon there is no terminal to read, so it says it on the desktop too.
say() {
  echo "$1" >&2
  if [[ ! -t 2 ]] && command -v notify-send >/dev/null; then notify-send -a "Claude (NVIDIA)" -i claude-desktop "Claude (NVIDIA)" "$1" || true; fi
}
stop() {
  say "$1"
  exit 1
}

found=""
for card in /dev/dri/renderD*; do
  if [[ "$(cat "/sys/class/drm/$(basename "$card")/device/vendor" 2>/dev/null)" == "0x10de" ]]; then
    found=1
    break
  fi
done
if [[ -z "$found" ]]; then
  stop "No NVIDIA card found."
fi

# Through X11: on Wayland the desktop drops a window drawn on this card when the screens hang on the
# other one, and the app crashes within a second.
run=(env __NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia)
egl=/usr/share/glvnd/egl_vendor.d/10_nvidia.json
if [[ -f "$egl" ]]; then run+=("__EGL_VENDOR_LIBRARY_FILENAMES=$egl"); fi
run+=(claude-desktop --ozone-platform=x11)

if [[ "${1:-}" == "--check" ]]; then
  echo "Would run: ${run[*]}"
  exit 0
fi

# A second start only brings the running app to the front, on the card it has.
if pgrep -x claude-desktop >/dev/null; then
  stop "Claude is already running. Quit it first, then start this again."
fi

began=$SECONDS
code=0
"${run[@]}" || code=$?
# Closed as soon as it opened: better the usual Claude than none.
if ((code != 0 && SECONDS - began < 20)); then
  say "It couldn't start on the NVIDIA card (code $code). Opening the usual Claude."
  sleep 1
  exec claude-desktop
fi
exit "$code"
