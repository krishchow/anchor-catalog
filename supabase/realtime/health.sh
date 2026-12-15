#!/bin/sh
exec curl -fsS --head -o /dev/null -H "Authorization: Bearer $ANON_KEY" \
  http://localhost:4000/api/tenants/realtime-dev/health
