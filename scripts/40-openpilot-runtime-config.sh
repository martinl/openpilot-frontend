#!/bin/sh
set -eu

js_escape() {
  printf '%s' "$1" | tr -d '\r\n' | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/<\//<\\\//g'
}

API_HOST="$(js_escape "${API_ENDPOINT:-${API_HOST:-http://localhost:3112}}")"
ATHENA_HOST="$(js_escape "${ATHENA_ENDPOINT:-${ATHENA_HOST:-http://localhost:3112}}")"
USERADMIN_HOST_URL="$(js_escape "${USERADMIN_URL:-${USERADMIN_HOST:-http://localhost:3112}}")"
GITHUB_CLIENT_ID="$(js_escape "${GITHUB_CLIENT:-${GITHUB_CLIENT_ID:-}}")"
MAPBOX_ACCESS_TOKEN="$(js_escape "${MAPBOX_TOKEN:-}")"

cat <<JSEOF > /usr/share/nginx/html/config.js
window.__APP_CONFIG__ = {
  apiUrl: "${API_HOST}",
  athenaUrl: "${ATHENA_HOST}",
  useradminUrl: "${USERADMIN_HOST_URL}",
  githubClientId: "${GITHUB_CLIENT_ID}",
  mapboxToken: "${MAPBOX_ACCESS_TOKEN}"
};
JSEOF
