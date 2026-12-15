#!/bin/sh
set -eu
export SUPABASE_DB_URL="postgresql://postgres:$POSTGRES_PASSWORD@$POSTGRES_HOST:$POSTGRES_PORT/postgres"
exec edge-runtime "$@"
