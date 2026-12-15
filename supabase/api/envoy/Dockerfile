FROM envoyproxy/envoy:v1.39.6
COPY *.yaml /etc/envoy/
COPY docker-entrypoint.sh /anchor.sh
ENTRYPOINT ["sh", "/anchor.sh"]
