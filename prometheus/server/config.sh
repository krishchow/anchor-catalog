#!/bin/sh
set -eu

days=${RETENTION_DAYS:-15}
if ! [ "$days" -ge 1 ] 2>/dev/null || ! [ "$days" -le 365 ] 2>/dev/null; then
  echo "RETENTION_DAYS must be an integer from 1 to 365" >&2
  exit 1
fi

cat <<EOF
global:
  scrape_interval: 15s
storage:
  tsdb:
    retention:
      time: ${days}d
scrape_configs:
  - job_name: prometheus
    static_configs:
      - targets: ["127.0.0.1:9090"]
EOF

[ -n "${SCRAPE_TARGETS:-}" ] || exit 0
cat <<EOF
  - job_name: services
    follow_redirects: false
    static_configs:
      - targets:
EOF

# Validate each address before including it in the generated YAML.
awk 'BEGIN {
  count = split(ENVIRON["SCRAPE_TARGETS"], targets, ",")
  for (i = 1; i <= count; i++) {
    address = targets[i]
    gsub(/^ +| +$/, "", address)
    split(address, parts, ":")
    if (address !~ /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*:[1-9][0-9]*$/ || parts[2] + 0 > 65535) {
      print "Expected SCRAPE_TARGETS to contain comma-separated host:port pairs" > "/dev/stderr"
      exit 1
    }
    printf "          - \"%s\"\n", address
  }
}'
