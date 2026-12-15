FROM supabase/postgres:17.6.1.136
COPY realtime.sql /docker-entrypoint-initdb.d/migrations/99-realtime.sql
COPY webhooks.sql /docker-entrypoint-initdb.d/init-scripts/98-webhooks.sql
COPY roles.sql /docker-entrypoint-initdb.d/init-scripts/99-roles.sql
COPY jwt.sql /docker-entrypoint-initdb.d/init-scripts/99-jwt.sql
COPY _supabase.sql /docker-entrypoint-initdb.d/migrations/97-_supabase.sql
COPY logs.sql /docker-entrypoint-initdb.d/migrations/99-logs.sql
COPY pooler.sql /docker-entrypoint-initdb.d/migrations/99-pooler.sql
COPY start.sh /anchor.sh
ENTRYPOINT ["sh", "/anchor.sh"]
RUN chmod 644 /docker-entrypoint-initdb.d/init-scripts/*.sql /docker-entrypoint-initdb.d/migrations/*.sql
