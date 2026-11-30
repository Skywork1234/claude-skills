#!/usr/bin/env bash
# Readiness check before running Appium tests.
# Usage: bash check_env.sh [appium_url]     (default http://127.0.0.1:4723)
# Prints one line per check: OK / MISSING / WARN, then a summary. Read-only.

APPIUM_URL="${1:-http://127.0.0.1:4723}"
problems=0

say() { printf '%-8s %s\n' "$1" "$2"; }

# 1. Robot Framework
if command -v robot >/dev/null 2>&1; then
  say OK "robot: $(robot --version 2>&1 | head -n1)"
else
  say MISSING "robot (Robot Framework) not found on PATH"
  problems=$((problems + 1))
fi

# 2. AppiumLibrary
if python3 -c "import AppiumLibrary" >/dev/null 2>&1; then
  say OK "robotframework-appiumlibrary is installed"
else
  say WARN "AppiumLibrary not importable by python3 (may be installed in another Python/venv)"
fi

# 3. Android devices
if command -v adb >/dev/null 2>&1; then
  devices=$(adb devices 2>/dev/null | awk 'NR>1 && $2=="device" {print $1}')
  unauthorized=$(adb devices 2>/dev/null | awk 'NR>1 && $2=="unauthorized" {print $1}')
  count=$(printf '%s\n' "$devices" | grep -c . || true)
  if [ "$count" -eq 0 ]; then
    say MISSING "no Android device/emulator connected"
    problems=$((problems + 1))
  else
    say OK "$count Android device(s) connected:"
    for d in $devices; do
      model=$(adb -s "$d" shell getprop ro.product.model 2>/dev/null | tr -d '\r')
      os=$(adb -s "$d" shell getprop ro.build.version.release 2>/dev/null | tr -d '\r')
      printf '         - %s  model=%s  android=%s\n' "$d" "${model:-?}" "${os:-?}"
    done
  fi
  if [ -n "$unauthorized" ]; then
    say WARN "device(s) waiting for USB-debugging permission on screen: $unauthorized"
  fi
else
  say WARN "adb not found (needed for Android; ignore if testing iOS only)"
fi

# 4. Appium server
if command -v curl >/dev/null 2>&1; then
  if curl -fsS --max-time 3 "$APPIUM_URL/status" >/dev/null 2>&1 \
     || curl -fsS --max-time 3 "$APPIUM_URL/wd/hub/status" >/dev/null 2>&1; then
    say OK "Appium server answers at $APPIUM_URL"
  else
    say MISSING "Appium server not answering at $APPIUM_URL (is 'appium' running?)"
    problems=$((problems + 1))
  fi
else
  say WARN "curl not found; cannot check Appium server"
fi

echo
if [ "$problems" -eq 0 ]; then
  echo "READY"
else
  echo "NOT READY ($problems problem(s))"
fi
exit 0
