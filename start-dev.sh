#!/usr/bin/env sh
# Start the full application in development mode from any working directory.
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR" || exit 1

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  printf '%s\n' 'Node.js 18 or newer (including npm) is required.' >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  npm ci --silent || {
    printf '%s\n' 'Dependency installation failed.' >&2
    exit 1
  }
fi

exec npm run dev
