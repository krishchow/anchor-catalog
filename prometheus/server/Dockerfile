FROM prom/prometheus:v3.13.7@sha256:51c6c8c4b7866c76507995b1a16559e32ea8e96a75f77aba60d681ff40a973b9
COPY --chmod=0644 config.sh /etc/prometheus/config.sh
ENTRYPOINT ["/bin/sh", "-ec", "sh /etc/prometheus/config.sh > /tmp/prometheus.yml; exec /bin/prometheus --config.file=/tmp/prometheus.yml --storage.tsdb.path=/prometheus"]
