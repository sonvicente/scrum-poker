#!/usr/bin/env bash
# Builds the project, boots the production server and checks it serves the app.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${SMOKE_PORT:-4000}"
npm run build >/dev/null
PORT="$PORT" node server/dist/main.js &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT

for _ in $(seq 1 30); do
  curl -sf "localhost:$PORT/healthz" >/dev/null && break
  sleep 0.5
done

curl -sf "localhost:$PORT/healthz" | grep -q '^ok$'
curl -sf "localhost:$PORT/" | grep -q '<div id="root"'
curl -sf "localhost:$PORT/sala/ABC234" | grep -q '<div id="root"'   # SPA fallback for deep links
echo "smoke ok"
