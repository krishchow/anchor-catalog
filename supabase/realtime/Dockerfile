FROM supabase/realtime:v2.177.1
COPY docker-entrypoint.sh /anchor.sh
ENTRYPOINT ["sh", "/anchor.sh"]
CMD ["/app/bin/server"]
COPY health.sh /health.sh

USER root
RUN chmod 644 /anchor.sh /health.sh
USER nobody
