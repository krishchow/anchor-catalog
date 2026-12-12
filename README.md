# Anchor curated catalog

Use Anchor Desktop to review Docker Compose applications, supply private settings and deploy locally or over SSH. Docker is required on the deployment machine.

## Browse the catalog

1. Open **Discover applications → Catalog** in Anchor.
2. Enter `https://github.com/krishchow/anchor-catalog` and choose **Review catalog**.
3. Review [the index](index.yaml) and confirm its digest against a trusted copy. Choose **Trust and load catalog** to save the reviewed revision.
4. Use **Review refreshed index** to check for additions and withdrawals. Each refresh requires confirmation.

## Try the installation page

[![Deploy with Anchor](https://krishchow.github.io/anchor-catalog/install/badge.svg)](https://krishchow.github.io/anchor-catalog/install/#repo=https%3A%2F%2Fgithub.com%2Fkrishchow%2Fanchor-catalog&ref=48798b9886c4552953e7e6592624aed43257b850&profile=default&subdir=sample)

This direct Git link opens a pinned [test application](sample/) for review. It runs nginx on a loopback port and an Alpine worker with a named data volume. Use a disposable access key. Neither service authenticates users with that value. Removing the stack can leave the volume behind. Direct Git links bypass catalog availability checks, so check the index for withdrawals before deploying.

Publishers can use `https://krishchow.github.io/anchor-catalog/install/` in **Generate README badge** after reviewing a pinned application in Anchor.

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

First confirm the entire diff changes only index.yaml. GitHub reads the pull_request workflow definition from the proposed merge. The workflow checks out only the trusted base revision. It fetches the proposed merge as Git objects, checks both parents and accepts only an ordinary `index.yaml` blob. It runs the base validator and dependency lockfile with install scripts disabled. It does not check out contributor content, run publisher hooks or invoke Docker.

The validator checks the catalog, append-only history, and immutable public source files for new releases. It checks each application and profile against local schema snapshots, verifies the manifest digest, and checks Compose service references and common credential bindings. It never accepts a schema URL from a submission. There is no remote fetch for an unchanged or newly withdrawn historical release.

These checks do not establish publisher identity or guarantee that an application is safe. Sensitive values can evade name-based screening. Independently review application files before merging. An index checksum cannot authenticate the first index a user imports. Distribute trusted Git revisions and publish withdrawal notices through an independent channel.

Keep `application.schema.json` and `profile.schema.json` synchronized with the corresponding Anchor release. Review changes to the validator and its dependency lock just as carefully as the workflow.
