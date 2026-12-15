FROM supabase/studio:2026.11.30-sha-2135b29
COPY main /app/edge-functions/main
COPY hello /app/edge-functions/hello
COPY deno.jsonc /app/edge-functions/
RUN chmod -R a+rX /app/edge-functions
