# Supabase for Anchor

Community development package based on [Supabase Docker](https://github.com/supabase/supabase/tree/9231922282e5c8bb7263f03bccbb23acf9e157bf/docker). One Compose file runs Studio, Envoy, Auth, PostgREST, Realtime, Storage, imgproxy, Postgres Meta, Edge Functions, Postgres and Supavisor. Use a fresh project and separate volumes per installation.

## Start here

1. Open the Supabase release from Anchor's catalog, or open this directory's `compose.yaml` directly. In the project profile picker select **Set up** for a profile below. Plain Compose alone lacks the required settings.
2. For a **new** local or routed cluster, set a strong Studio password. Anchor generates the JWT signing secret, signed anon and service role keys, encryption keys, database password and secret base. Leave generated fields blank. For an existing external database, supply its original credentials. Keep recoverable copies of important keys. If Anchor warns that secrets are session-only, supply and save your own credentials before creating persistent data. The optional `node keys.mjs` helper generates six values for manual setup. Signed legacy JWTs expire after five years.
3. Check the ports, gateway origin and redirect site. Choose **Create local profile** to make further edits, or **Create and deploy**. Allow time for image downloads, builds, database migrations and the first Edge Runtime dependency download.
4. Open <http://127.0.0.1:8000> and sign in as `supabase` with the Studio password. Client apps use the gateway origin and anon key. Session and transaction poolers listen on loopback ports 5432 and 6543 with user `postgres.anchor` and database `postgres`. Change the published ports if occupied. Keep the gateway origin in sync.

| Profile | Settings |
| --- | --- |
| `local` (default) | Bundled database. For a remote machine, forward the gateway with `ssh -N -L 8000:127.0.0.1:8000 mini.local` and keep the default origin. Loopback ports belong to the Docker host. |
| `external-postgres` | Set a container-reachable DNS name or IPv4 address, port and shared URL-safe role password. The db container only probes readiness. No local server starts. Use a private network. |
| `routed` | Bundled database with routing metadata. Enter an HTTPS origin such as `https://supabase.example.org` and the actual Auth redirect site. Select **Configure proxy for api-gw** to save the hostname and route to container port 8000 in Anchor. Check DNS and TLS in Proxy settings before deployment. Leave it unchecked for a separately managed proxy. Routing also exposes Studio, so restrict access before publishing. |

The external target must be a dedicated Supabase-initialized cluster with the postgres and _supabase databases, extensions, roles and schemas from the bundled initialization scripts. A plain PostgreSQL server is insufficient. Clients connect directly and may run migrations. Use the same keys and existing pooler settings when reconnecting. Back up the database independently before attaching it. This profile does not migrate data, provision roles, configure TLS or use Anchor's generic single-user database swap.

## Customize and maintain

For a browser app on the same computer, pass the gateway origin and anon key to the Supabase client. Never put the service role key or database password in frontend code. Apply row-level security policies before storing user data. The default Auth site is http://localhost:3000. Match it to the frontend and add explicit callback URLs as needed.

A separate app container cannot reach the gateway through its own loopback. A backend on the same Compose network can use http://api-gw:8000 internally. Browser code still needs the browser-facing origin. For a phone or LAN client, use a reachable private HTTPS hostname and proxy. The default ports are inaccessible from other machines directly.

| Setup option | Default and effect |
| --- | --- |
| Disable new registrations | True. For disposable local testing, set false and enable automatic confirmation. Automatic confirmation bypasses email ownership verification. |
| Outgoing email | Off. For shared apps, configure SMTP host, port, sender and credentials and leave automatic confirmation off. Test confirmation and recovery links. |
| Maximum API rows | 1,000 per response, shared by Studio and PostgREST. Paginate larger queries. |
| Maximum upload | 52,428,800 bytes (50 MiB). Proxy and bucket limits still apply. |
| Studio project name | Supabase. Independent of Compose project and volume identity. |

Adjust routing, ports and other environment variables in the saved profile. For external Postgres plus routing, use the external profile with the HTTPS gateway origin and configure the same proxy manually. Preserve the original credentials when restarting. New answers do not rotate stored database credentials.

Back up Postgres consistently using database tools, along with Storage objects, snippets and keys. Test restores. Named volumes survive ordinary stops. Use a new project or a planned migration to change database targets. Never start two installations on the same data.

## Source and checks

See the [self-hosting guide](https://supabase.com/docs/guides/self-hosting/docker) and [upstream license](LICENSE). The upstream SQL, Envoy templates, Realtime startup script, pooler configuration and main Edge worker are vendored at the revision above. The Envoy entrypoint adds configuration checks. The Compose adaptation uses versioned image tags, local Dockerfiles and named volumes instead of host mounts. The included hello function uses the main worker's JWT verification. To customize functions, edit a separate checkout and rebuild. Images and runtime imports have their own licenses and can change independently.

From the catalog root run `node --test supabase/package.test.mjs`. After deployment check Studio authentication, the REST schema with service credentials, Storage, a Realtime heartbeat, the hello function with a valid bearer JWT and both SQL pooler ports. For external mode verify a test write in the independent database.

## Connect another Anchor project

Version 0.3.0 requires an Anchor build with Connections. Use 0.2.0 for the earlier generated-key setup. Start the local or routed profile first. In the other project's setup, choose the same Docker target, select this installation for a `supabase/v1` connection, and approve use of the anonymous client key. Use `auth: apikey` and `check: /auth/v1/settings`. The gateway restricts the REST root to administrators.

Only the gateway joins the dedicated link network on this side. Every authorized consumer on that link can contact its peers. The container URL uses Docker DNS, while the browser URL uses the gateway origin you entered. For a remote loopback origin use the SSH tunnel above. The service-role key stays in Supabase. Set row-level security for client access. The external database profile keeps its manually supplied credentials private.

If you edit the provider, deploy it again and reselect it in the consumer setup. Disconnect or stop consumers before removing the provider. Existing containers retain their environment until recreated.
