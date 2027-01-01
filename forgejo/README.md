# Forgejo for Anchor

Host your own npm packages, Python distributions, OCI images and Git repositories in one [Forgejo container](https://forgejo.org/docs/v17.0/admin/installation/docker/). SQLite, package files, repositories and settings share a named volume. This package does not configure a pull-through cache for public registries.

## First installation

1. Open **Forgejo** in Anchor or open [compose.yaml](compose.yaml) directly. Choose **Local package registry** and **Set up**. If you change the host port, update the base URL to match. With plain Compose, run `docker compose up -d` in this directory.
2. Visit <http://127.0.0.1:3000/> on the Docker host. For a remote host, run `ssh -N -L 3000:127.0.0.1:3000 user@host` and open that address locally. Keep the installer off shared networks. Anyone who can reach it could create the administrator.
3. Keep **SQLite3**, the default data paths and internal HTTP port `3000`. Check the base URL, enter `0` for the SSH port and leave registration disabled and sign-in required. Expand **Administrator Account Settings** and create your administrator **before** submitting the form. The container can report healthy while the installer is still waiting.
4. Sign in and create a private organization for team packages. Invite only the intended users. Review the owner’s visibility and membership before publishing. Linking a package to a repository does not set its access permissions.

## Publish and install

In **Settings → Applications**, create a personal access token with `write:package` for publishing or `read:package` for downloads. Use a separate token per client and store it in the client's credential store or your CI secret manager. Keep credentials out of repository files.

Replace `OWNER` with your Forgejo user or organization name. These examples use the default loopback address.

| Client | Registry address |
| --- | --- |
| [npm](https://forgejo.org/docs/v17.0/user/packages/npm/) | Set your scope’s registry to `http://127.0.0.1:3000/api/packages/OWNER/npm/` and scope the npm token to the same host and path. |
| [Twine](https://forgejo.org/docs/v17.0/user/packages/pypi/) | Upload to `http://127.0.0.1:3000/api/packages/OWNER/pypi` using your username and token. |
| pip | Use `http://127.0.0.1:3000/api/packages/OWNER/pypi/simple/` as the index URL. |
| [Docker or OCI](https://forgejo.org/docs/v17.0/user/packages/container/) | Run `docker login 127.0.0.1:3000` with your username and token. Tag and push `127.0.0.1:3000/owner/image:tag` using lowercase names. The Docker daemon must be able to reach the registry. |

## Remote clients and backups

For shared access, finish installation first. Use a dedicated HTTPS hostname at the root of your [reverse proxy](https://forgejo.org/docs/v17.0/admin/setup/reverse-proxy/). Forward the original host and scheme, including requests for `/v2/` and `/api/`. Allow uploads large enough for your images. Keep the application port on loopback. In the registry service environment, set `FORGEJO__security__REVERSE_PROXY_TRUSTED_PROXIES` to the proxy addresses as seen by Forgejo. No SSH port is published.

Set **Forgejo base URL** to the external URL, for example `https://packages.example.org/`, and redeploy. In plain Compose, change `FORGEJO__server__ROOT_URL`. Use the new hostname in clients, including Docker login. Check that an anonymous client cannot pull your private artifacts.

The image is pinned by digest. Check [Forgejo releases](https://forgejo.org/releases/) for security updates. Stop Forgejo before backing up the full `registry-data` volume mounted at `/data`. Protect backups like credentials and test restoration before upgrading. Removing the volume deletes the registry, accounts and repositories.
