#!/bin/sh
set -eu
if [ "${1:-}" = check ]; then
  exec pg_isready -h "${EXTERNAL_HOST:-127.0.0.1}" -p "$POSTGRES_PORT" -U postgres
fi
if [ -n "${EXTERNAL_HOST:-}" ]; then
  # Retain the Compose health dependency without starting a second server.
  exec sleep infinity
fi
exec docker-entrypoint.sh "$@"
