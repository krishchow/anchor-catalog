#!/bin/sh
set -eu
export DATABASE_URL="ecto://supabase_admin:$POSTGRES_PASSWORD@$POSTGRES_HOST:$POSTGRES_PORT/_supabase"
exec /usr/bin/tini -s -g -- /app/limits.sh /bin/sh -ec '
  /app/bin/migrate
  /app/bin/supavisor eval "$(cat /etc/pooler/pooler.exs)"
  exec /app/bin/server'
