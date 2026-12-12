# Anchor curated catalog

This template is a standalone **public GitHub repository**. Its empty `index.yaml` is immediately readable by Anchor. Put the contents at the root of a new repository, including `.github`, excluding `node_modules`. No account server, container registry or private credentials are needed to host the catalog.

## Set up review

1. In a trusted copy, install Node.js 22 or later. Run `npm ci --ignore-scripts` and `npm test`. The tests use synthetic application files and do not contact publishers.
2. Set a default branch, designate maintainers and document how publishers prove namespace ownership. Require pull requests, independent review and dismissal of stale approvals. Protect the workflow, lockfile, schemas and validator from publisher changes.
3. Enable GitHub Actions on GitHub-hosted runners. Keep the workflow read-only and secret-free. Verify a trial submission on the new repository before accepting real packages.
4. Reviewers must check the workflow run for the current head and base. A stale merge or missing merge ref requires a branch update. The workflow runs on the trusted base with `pull_request_target`. A green check on an earlier revision is insufficient.
5. Share a trusted checkout or authenticated copy of `index.yaml` with users. In Anchor, open **Discover applications → Catalog → Load index**. Reload a newer copy to see new releases and withdrawals. The desktop cache supports offline search.

## Submit a release

Generate an entry from **Prepare catalog entry** in the Git source review. Add it as a list item under `applications`. For a new version of an existing package, add the release to its existing `releases` list. Place preferred releases first. Use a publisher-scoped name such as `@example/photos` and a canonical public GitHub or GitLab HTTPS URL without a trailing slash or `.git` suffix.

Supply the full 40-character lowercase Git commit and lowercase SHA-256 of the exact bytes of `.anchor/app.yaml` in the selected directory. Line-ending changes matter. From the source repository, a maintainer can check a pinned manifest with `git show COMMIT:deploy/.anchor/app.yaml | shasum -a 256`. Adjust the directory for your application. Check that the Git command succeeded.

Submit only the updated index. The review workflow rejects changes to any other file. Keep validator maintenance separate and restrict it to trusted maintainers using your repository's administrative change process. Never weaken these checks in a submission.

## Curation policy

- Confirm ownership independently of the name in a submission. Check the upstream repository, authorization for the publisher namespace, and licensing. Document community distributions accurately.
- Inspect every new release for secrets, executable behavior, Docker access, image provenance, data migrations and network exposure. Make permission changes clear to users. Never execute submitted builds on the review runner.
- Keep package IDs and source repositories stable. A published version permanently fixes its Git commit, manifest digest, application directory and default profile. Do not remove existing entries. Set `withdrawn: true` on a release to retire it. This flag cannot be reversed. Publish a new version for a corrected release.
- Keep the full catalog and each reviewed source file at or below 256 KiB. The validator supports at most 64 public file requests per submission. Use ordinary relative paths and explicit Compose service definitions. The initial review policy excludes aliases, remote includes for referenced services, and paths requiring URL encoding.

## What automated review covers

The workflow checks out only the trusted base revision. It fetches the proposed merge as Git objects, checks both parents and accepts only an ordinary `index.yaml` blob. It runs the base validator and dependency lockfile with install scripts disabled. It does not check out contributor content, run publisher hooks or invoke Docker.

The validator checks the catalog, append-only history, and immutable public source files for new releases. It checks each application and profile against local schema snapshots, verifies the manifest digest, and checks Compose service references and common credential bindings. It never accepts a schema URL from a submission. There is no remote fetch for an unchanged or newly withdrawn historical release.

These checks do not establish publisher identity or guarantee that an application is safe. Sensitive values can evade name-based screening. Independently review application files before merging. An index checksum cannot authenticate the first index a user imports. Distribute trusted Git revisions and publish withdrawal notices through an independent channel.

Keep `application.schema.json` and `profile.schema.json` synchronized with the corresponding Anchor release. Review changes to the validator and its dependency lock just as carefully as the workflow.
