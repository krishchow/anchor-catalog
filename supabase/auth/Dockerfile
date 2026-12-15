FROM supabase/gotrue:v2.199.0
COPY start.sh /anchor.sh
ENTRYPOINT ["sh", "/anchor.sh"]

USER root
RUN chmod 644 /anchor.sh
USER supabase
