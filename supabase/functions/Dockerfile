FROM supabase/edge-runtime:v1.79.2
COPY main /home/deno/functions/main
COPY hello /home/deno/functions/hello
COPY deno.jsonc /home/deno/functions/
COPY start.sh /anchor.sh
ENTRYPOINT ["sh", "/anchor.sh"]
