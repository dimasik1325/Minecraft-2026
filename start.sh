#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
PORT="${1:-8080}"
SERVE_DIR="."
if [ -f dist/index.html ]; then SERVE_DIR="dist"; fi
printf '\nNEXUS 2030 // CRYO AWAKENING 2030.13\n'
printf 'Local server: http://localhost:%s\n' "$PORT"
printf 'Press Ctrl+C to stop the server.\n\n'
if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$SERVE_DIR"
elif command -v python >/dev/null 2>&1; then
  python -m http.server "$PORT" --bind 0.0.0.0 --directory "$SERVE_DIR"
else
  if [ -f dist/index.html ]; then
    echo 'Python was not found. Open dist/index.html in your browser instead.'
  else
    echo 'Python was not found. Open index.html in your browser instead.'
  fi
  exit 1
fi
