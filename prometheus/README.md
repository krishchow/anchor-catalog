# Prometheus for Anchor

This community package runs [Prometheus](https://prometheus.io/docs/prometheus/latest/getting_started/) with persistent storage and a local query UI. It collects its own metrics every 15 seconds so you can try it before connecting any services.

## Start monitoring

1. Choose **Prometheus** in Anchor’s catalog or open [compose.yaml](compose.yaml) directly. Select **Local Prometheus** and choose **Set up**.
2. Keep port `9090` or choose another free port. Leave **Additional scrape targets** blank for a first run. Choose **Create and deploy**.
3. Open <http://127.0.0.1:9090> and run `up` after the first scrape. A value of `1` means the last scrape succeeded. Open [Targets](http://127.0.0.1:9090/targets) to see errors for any target reporting `0`.

For plain Docker Compose, run `docker compose up -d --build` in this directory. Change `SCRAPE_TARGETS` and `RETENTION_DAYS` in your own Compose copy and run the command again to apply changes.

## Add services or host metrics

In **Edit setup answers**, enter comma-separated DNS names or IPv4 addresses with ports, such as `nas.lan:9100, app.lan:8080`. Redeploy and query `up{job="services"}`. Each target must serve Prometheus metrics at `http://HOST:PORT/metrics` without authentication or redirects. Use trusted private endpoints. For HTTPS, custom paths or authentication, customize the [configuration generator](server/config.sh) in a separate checkout and rebuild.

For Linux CPU, memory and disk metrics, run [Node Exporter](https://prometheus.io/docs/guides/node-exporter/) on the machine you want to monitor and add its reachable address, for example `nas.lan:9100`. Try `node_memory_MemAvailable_bytes`. This package has no Docker socket or host filesystem access. It cannot discover other containers automatically. Inside Prometheus, `localhost` refers to its own container.

## Access and storage

The UI and API have no login. Keep the loopback binding. For a remote Docker host, forward the port with `ssh -N -L 9090:127.0.0.1:9090 user@host`. Adjust ports to match your deployment. In Anchor builds with Connections, trusted projects on the same Docker target can request the `prometheus/v1` URL with `check: /-/ready` and `auth: none`. This grants access to all collected metrics.

The `metrics` volume keeps samples across container replacements. Retention defaults to 15 days and can be set from 1 to 365 days. Monitor free space as you add targets. Stop Prometheus before copying the volume for a backup.

## Checks

From the catalog root run `node --test prometheus/package.test.mjs`. With the Compose project running, use `docker compose exec prometheus promtool check config /tmp/prometheus.yml` from this directory to validate the active configuration.
