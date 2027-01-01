# Silo for Anchor

Run [PGSTY Silo](https://github.com/pgsty/silo) as a standalone S3-compatible object store. One container serves the S3 API and the management console. It uses a named Docker volume and needs no external database or other Anchor app.

## Get started

1. Choose **Silo** in the catalog or open [compose.yaml](compose.yaml) in Anchor. Select **Local S3 and console** and choose **Set up**. Keep the API and console on different ports.
2. Supply a unique root user and a long random password from a password manager, or leave both blank for Anchor to generate them. Save both values before storing data. If Anchor warns that credentials are session-only, supply and retain your own.
3. Choose **Create and deploy**. Open <http://127.0.0.1:9001> and sign in with the root user and password. To retrieve generated credentials, run `printenv MINIO_ROOT_USER MINIO_ROOT_PASSWORD` in a private terminal inside the running Silo container. This prints the secrets. Keep the output out of logs and screenshots.
4. Create a private bucket. Give each application a separate access key and secret with permissions limited to its bucket. From the Docker host, use `http://127.0.0.1:9000` as the S3 endpoint and select path-style addressing. Test an upload and download with the application's credentials.

For a remote Docker host, forward the default ports with `ssh -N -L 9000:127.0.0.1:9000 -L 9001:127.0.0.1:9001 user@host`. Adjust the port numbers if you changed them. Loopback inside another container refers to that container.

## Connect another project

Both profiles offer an `s3/v1` connection on the same Docker target. Consumers can bind the `url` output and use `check: /minio/health/ready` with `auth: none`. The readiness check only confirms reachability. Supply the bucket and scoped credentials separately. Anchor does not share the root keys. Link only trusted projects because peers on the shared network can also reach the console port.

For HTTPS clients, choose **S3 API with HTTPS proxy**, select **Configure proxy for silo**, and enter a dedicated hostname such as `s3.example.org`. Verify DNS and TLS in Anchor. Route only the API on container port 9000. Preserve the request host, path and query string for S3 signatures. Use the client-facing endpoint when generating presigned URLs. The console has no proxy route.

## Storage and recovery

The `objects` volume holds buckets, objects and Silo metadata under `/data`. Back up the entire volume with Silo stopped, keep a separate copy off the host and test restoration with the original root credentials. Removing the volume deletes all buckets. A single host provides no redundancy.

The image is pinned by digest. Check [Silo releases](https://github.com/pgsty/silo/releases) before upgrading. Plain Compose requires a private override supplying both `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD`. The startup check refuses blank values and the upstream default login.
