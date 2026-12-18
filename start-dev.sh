#!/usr/bin/env sh
# Start the full application in development mode from any working directory
# and open the browser automatically once the app is ready.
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

# Wait for the app in the background (through the Vite proxy so both the
# frontend and backend must be up), then open the browser exactly once.
(
  i=0
  while [ "$i" -lt 90 ]; do
    if node -e "fetch('http://localhost:5173/api/health').then(function (r) { process.exit(r.ok ? 0 : 1); }).catch(function () { process.exit(1); })" 2>/dev/null; then
      break
    fi
    i=$((i + 1))
    sleep 1
  done
  case "$(uname -s)" in
    Darwin) open "http://localhost:5173" 2>/dev/null ;;
    *) command -v xdg-open >/dev/null 2>&1 && xdg-open "http://localhost:5173" >/dev/null 2>&1 || true ;;
  esac
) &

exec npm run dev
