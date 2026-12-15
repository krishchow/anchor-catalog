#!/bin/sh
set -eu
export DATABASE_URL="postgres://supabase_storage_admin:$POSTGRES_PASSWORD@$POSTGRES_HOST:$POSTGRES_PORT/postgres"
exec docker-entrypoint.sh node dist/start/server.js
