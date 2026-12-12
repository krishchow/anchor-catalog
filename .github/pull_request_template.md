## Submission

- Package ID and release version
- Source repository and exact commit
- Application directory and default profile
- Link to evidence of publisher authorization
- License and upstream relationship
- Added or removed host access, mounts, public ports and external dependencies
- Backup and migration guidance, or reason for withdrawal

## Contributor checklist

- [ ] Only `index.yaml` changes.
- [ ] All existing package names, repositories and release pins remain intact.
- [ ] The manifest digest covers the exact bytes at the submitted commit.
- [ ] I inspected the application, Compose files and profiles for credentials, local bindings and sensitive defaults.
- [ ] No credentials or private infrastructure details appear in this submission.

## Maintainer review

- [ ] Verify namespace ownership independently and inspect upstream changes.
- [ ] Check release identity, default profile, license, deployment access and persistent data implications.
- [ ] Confirm the trusted review workflow ran for this exact proposal against the current base.
- [ ] Require an independent approval after the last change.
