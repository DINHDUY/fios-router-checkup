# Implementation Plan: GitHub Release and Cross-Platform Packaging Readiness

**Date**: 2026-11-29 | **Spec**: Release-readiness review from 2026-11-29

## Summary

Prepare Fios Router Checkup for a public, repeatable GitHub release pipeline. The work adds test gates, platform signing and notarization, complete package metadata, deterministic builds, repository hygiene, artifact verification, update/documentation behavior, and resilient release publishing.

## Implementation Status

- **Completed**: 26 of 30 tasks.
- **Open for manual intervention**: macOS certificate and notarization secrets (T007-T008), Windows Authenticode certificate secrets (T010), and GitHub Actions/release permission verification (T030).
- **Validated locally**: npm build/test, Python 16-test suite, Rust 2-test suite, Cargo check, version synchronization, workflow YAML parsing, and packaged executable `--help` smoke test.

## Requirements

| ID | Priority | Requirement |
|---|---|---|
| REQ-001 | P0 | Every pull request and release candidate runs frontend, Python, and Rust tests before packaging. |
| REQ-002 | P0 | macOS installers use a Developer ID signature and pass Apple notarization and stapling before publication. |
| REQ-003 | P0 | Windows MSI and NSIS installers are code-signed and can be verified by users. |
| REQ-004 | P1 | Package metadata, icons, descriptions, publisher, homepage, and licenses are complete and professional. |
| REQ-005 | P1 | Release dependencies and toolchains are pinned sufficiently for reproducible builds. |
| REQ-006 | P1 | Generated build, virtual-environment, cache, target, and sidecar artifacts are excluded from source control. |
| REQ-007 | P0 | Draft release creation is retry-safe and does not leave a partial or duplicate release. |
| REQ-008 | P1 | Published installers have checksums and an auditable build/provenance trail. |
| REQ-009 | P1 | The app has a documented update strategy, with manual or automatic updates explicitly supported. |
| REQ-010 | P0 | Each platform matrix build performs a packaged-runtime smoke test. |
| REQ-011 | P1 | The public repository has release, security, licensing, ownership, and contribution policies. |
| REQ-012 | P0 | Tag, Tauri, npm, Cargo, and Python package versions remain synchronized. |
| REQ-013 | P1 | Maintained source and documentation contain no stale `sidecar/` build paths or old folder-name references. |

## Technical Context

- **Language/Version**: TypeScript 6, React 19, Rust edition 2024, Python 3.12
- **Primary Dependencies**: Tauri 2, Vite 8, Playwright, PyInstaller 6.22.3, uv
- **Storage**: None for release state; local reports are exported by the app
- **Testing**: npm build, pytest, cargo test/check
- **Target Platform**: macOS Apple Silicon and Intel, Windows x64, Linux x64
- **Release Hosting**: GitHub Actions and GitHub Releases
- **Constraints**: No password collection by the app; packaged sidecar remains read-only

## Constitution Check

- No repository constitution exists in this workspace, so this plan uses the professional-release gates from the review.
- Least privilege: workflow permissions remain read-only except the isolated release job.
- Determinism: production builds use locked manifests and pinned runtimes/build actions.
- Supply-chain safety: third-party actions, dependencies, and release artifacts are identified or pinned.
- Verification: tests and packaged smoke checks gate publication.

## Applied Guidelines

- GitHub Actions: separate PR CI from release publishing, pin untrusted third-party actions, minimize secrets to signing jobs, and retain artifacts with a short retention period.
- Tauri: keep external binaries target-triple named and verify their presence before bundling.
- Python: build from `tools/` using `uv.lock`; do not rely on an ambient PyInstaller installation.
- macOS/Windows: sign distributable binaries before bundle publication; never ship ad-hoc or unsigned release artifacts.
- Documentation: keep [README.md](../../../README.md) user-focused and [CONTRIBUTING.md](../../../CONTRIBUTING.md) developer-focused.

## Implementation Steps

### Phase 1: Setup and CI Gates

#### 1.1 [P0] Add deterministic continuous integration
- **Requirements**: REQ-001, REQ-005, REQ-010
- **Description**: Add `.github/workflows/ci.yml` for pull requests and pushes. Run `npm ci`, `npm run build`, `cd src-tauri && cargo test`, `cd src-tauri && cargo check`, and `cd tools && uv run --locked --group dev python -m pytest tests/ -q`. Build no release packages in PR CI unless a bounded smoke job is needed.

#### 1.2 [P0] Make the release workflow publish only tested candidates
- **Requirements**: REQ-001, REQ-010
- **Description**: In `.github/workflows/release.yml`, run tests in the matrix before sidecar and installer creation. Fail immediately if a platform triple, smoke executable, or expected bundle format is missing.

#### 1.3 [P1] Pin build inputs
- **Requirements**: REQ-005
- **Description**: Replace floating Rust `stable` and major-tag release dependencies with reviewed versions. Pin PyInstaller and GitHub Actions. Add a lock for every production build tool that can affect output.

### Phase 2: Signing and Package Metadata

#### 2.1 [P0] Implement macOS signing, notarization, and stapling
- **Requirements**: REQ-002
- **Description**: Replace `APPLE_SIGNING_IDENTITY: '-'` in `.github/workflows/release.yml` with a Developer ID workflow. Import the certificate and temporary keychain from GitHub secrets, notarize generated DMGs/apps, and staple each DMG or application. Define and document secret names and rotation.

#### 2.2 [P0] Implement Windows code signing
- **Requirements**: REQ-003
- **Description**: Add reviewed MSI and NSIS signing to `.github/workflows/release.yml` using GitHub-protected signing credentials or a supported cloud signer. Verify signatures after signing and fail the matrix job on verification failure.

#### 2.3 [P1] Replace placeholder package metadata
- **Requirements**: REQ-004
- **Description**: Complete `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `package.json` with the product name, publisher, description, homepage, repository, license, copyright, and supported bundle metadata.

### Phase 3: Build Hygiene and Versioning

#### 3.1 [P1] Ignore generated artifacts
- **Requirements**: REQ-006
- **Description**: Update `.gitignore` for `dist/`, `src-tauri/target/`, `src-tauri/binaries/audit-sidecar-*`, `tools/.venv/`, `tools/.pytest_cache/`, `tools/build/`, `tools/dist/`, and common OS/editor artifacts. Keep source certificate and lockfiles tracked.

#### 3.2 [P0] Add version synchronization
- **Requirements**: REQ-012
- **Description**: Define one release version source or a verification script that compares `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `package.json`, `tools/pyproject.toml`, and the `v*` tag. Reject mismatches before building.

#### 3.3 [P1] Remove stale folder references
- **Requirements**: REQ-013
- **Description**: Replace or document remaining `sidecar` protocol terminology only where it describes a Tauri external binary. Remove maintained build paths that reference `sidecar/`; preserve the external executable name `audit-sidecar` unless a separate breaking rename is intentionally scheduled.

### Phase 4: Release Artifact Hardening

#### 4.1 [P0] Add packaged-runtime smoke tests
- **Requirements**: REQ-010
- **Description**: After each platform executable is produced, run `--help` and an allowed private-host invocation for the sidecar. In macOS/Linux and Windows installer smoke environments, verify that the external binary exists at the Tauri target-triple name and is executable/signature-valid.

#### 4.2 [P0] Make release creation retry-safe
- **Requirements**: REQ-007
- **Description**: Replace unconditional `gh release create` in `.github/workflows/release.yml` with a create-or-edit flow. Verify the tag exists, reuse an existing draft for the same tag, upload only verified assets, and refuse to publish non-draft or partially signed assets.

#### 4.3 [P1] Generate checksums and attestations
- **Requirements**: REQ-008
- **Description**: Generate SHA-256 checksums for installer assets, upload them as release assets, and configure GitHub artifact/build attestations. Record the release commit/tag and expected asset names.

### Phase 5: User and Repository Readiness

#### 5.1 [P1] Define and document the update strategy
- **Requirements**: REQ-009
- **Description**: Add a manual-download policy as the initial supported behavior unless signed Tauri updater infrastructure is implemented. Update [README.md](../../../README.md) and in-app version/help text to identify how users discover and install new releases.

#### 5.2 [P1] Add repository governance files
- **Requirements**: REQ-011
- **Description**: Add `LICENSE`, `SECURITY.md`, issue and pull-request templates, `CODEOWNERS` if maintainers are known, and an explicit support/version policy. Verify the repository settings allow GitHub Actions to create releases as documented.

## Testing Strategy

- **appType**: mixed desktop app (Tauri shell, React UI, packaged Python executable)
- **Critical journeys**:
  1. Frontend builds and all seven audit steps render.
  2. Python audit fixture tests pass on each supported host.
  3. Rust bridge invokes the target-triple external binary and handles success/errors.
  4. macOS DMG, Windows MSI/NSIS, and Linux package/deb/rpm/AppImage artifacts install and start.
  5. Signing, notarization, signatures, checksums, and release assets verify.
- **Primary validation stack**: GitHub-hosted macOS/Windows/Linux runners plus native package smoke checks.
- **Fallback**: if hosted installer UI automation is unavailable, retain signature, binary, `--help`, and startup smoke checks for every matrix job.
- **Acceptance criteria**: no unsigned/notarization-failed installer proceeds to upload or draft release; no test failure or version mismatch proceeds to packaging; release assets exactly match the signed bundles and SHA-256 manifest.
- **Test data**: fixture router responses only. Live router and browser tests remain opt-in and credential-free.

## Task Breakdown

### Phase 1: Setup and CI Gates

- [x] T001 [P] [Plan:1.1] Create `.github/workflows/ci.yml` with npm, pytest, and Rust test/build jobs.
- [x] T002 [P] [Plan:1.1] Add npm dependency and Rust cache settings with `actions/setup-node` and a pinned Rust toolchain.
- [x] T003 [Plan:1.2] Update `.github/workflows/release.yml` to run test steps before sidecar packaging.
- [x] T004 [Plan:1.2] Add explicit target-triple and bundle-format assertions to `.github/workflows/release.yml`.
- [x] T005 [P] [Plan:1.3] Pin action versions and the Rust/Python/PyInstaller toolchain versions in CI and release workflows.
- [x] T006 [P] [Plan:1.3] Convert `tools/pyproject.toml` PyInstaller tooling to a locked build dependency or lockfile-based setup.

### Phase 2: Signing and Package Metadata

- [ ] T007 [Plan:2.1] Configure macOS Developer ID certificate/keychain imports in `.github/workflows/release.yml`. **Manual intervention: add signing secrets.**
- [ ] T008 [Plan:2.1] Replace the ad-hoc signing setting with notarization and stapling commands. **Manual intervention: add Apple credentials.**
- [x] T009 [Plan:2.1] Add macOS signature/notarization verification before artifact upload.
- [ ] T010 [P] [Plan:2.2] Configure Windows MSI and NSIS code-signing credentials and signing commands. **Manual intervention: add certificate secrets.**
- [x] T011 [P] [Plan:2.2] Add Windows Authenticode verification before artifact upload.
- [x] T012 [P] [Plan:2.3] Update `src-tauri/Cargo.toml` package metadata.
- [x] T013 [P] [Plan:2.3] Update `src-tauri/tauri.conf.json` product, publisher, description, homepage, license, and bundle metadata.
- [x] T014 [P] [Plan:2.3] Synchronize `package.json` product and repository metadata.

### Phase 3: Build Hygiene and Versioning

- [x] T015 [P] [Plan:3.1] Update `.gitignore` for virtual environments, build outputs, caches, targets, and generated sidecars.
- [x] T016 [P] [Plan:3.1] Remove already-generated release artifacts from the working tree and confirm they are ignored.
- [x] T017 [Plan:3.2] Add a version verification script for npm, Cargo, Tauri, Python, and release tags.
- [x] T018 [Plan:3.2] Add version verification to CI and `.github/workflows/release.yml`.
- [x] T019 [P] [Plan:3.3] Scan maintained source, workflow, Makefile, and documentation for stale `sidecar/` paths.

### Phase 4: Release Artifact Hardening

- [x] T020 [Plan:4.1] Add private-host and `--help` smoke commands for `tools/dist/audit-sidecar*`.
- [x] T021 [Plan:4.1] Verify target-triple binary presence in every `.github/workflows/release.yml` matrix job.
- [x] T022 [Plan:4.2] Implement create-or-edit logic for the GitHub draft release.
- [x] T023 [Plan:4.2] Reject duplicate, unsigned, missing, or unexpected release assets.
- [x] T024 [P] [Plan:4.3] Generate SHA-256 checksums for all installer assets.
- [x] T025 [P] [Plan:4.3] Enable GitHub artifact/build attestations and attach or publish provenance.

### Phase 5: User and Repository Readiness

- [x] T026 [Plan:5.1] Document the chosen manual or automatic update behavior in `README.md` and `CONTRIBUTING.md`.
- [x] T027 [Plan:5.1] Decide whether in-app update discovery is needed and add a user-facing update notice if required.
- [x] T028 [P] [Plan:5.2] Add `LICENSE`, `SECURITY.md`, and release/support policy files.
- [x] T029 [P] [Plan:5.2] Add issue, pull-request, and optional CODEOWNERS templates under `.github/`.
- [ ] T030 [Plan:5.2] Verify repository Actions release permissions and document required signing secrets. **Manual intervention: verify GitHub repository settings.**

## Project Structure

```text
.github/
  workflows/
    ci.yml
    release.yml
  ISSUES_TEMPLATE/
  pull_request_template.md
.gitignore
CONTRIBUTING.md
LICENSE
README.md
SECURITY.md
src-tauri/
  tauri.conf.json
  Cargo.toml
  binaries/
tools/
  pyproject.toml
  uv.lock
  src/
  tests/
```

## Requirement Mapping

| REQ ID | Description | Plan Items | Implementation Evidence |
|---|---|---|---|
| REQ-001 | Test gates | 1.1, 1.2 | `.github/workflows/ci.yml`, `.github/workflows/release.yml` |
| REQ-002 | macOS signing/notarization | 2.1 | `.github/workflows/release.yml`, documented secrets and verification |
| REQ-003 | Windows signing | 2.2 | `.github/workflows/release.yml`, signature verification |
| REQ-004 | Package metadata | 2.3 | `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `package.json` |
| REQ-005 | Reproducible builds | 1.3 | pinned actions/toolchains and locked Python build setup |
| REQ-006 | Artifact hygiene | 3.1 | `.gitignore`, removed generated artifacts |
| REQ-007 | Retry-safe release | 4.2 | create-or-edit release logic in `.github/workflows/release.yml` |
| REQ-008 | Checksums and attestations | 4.3 | SHA-256 manifest and GitHub attestations |
| REQ-009 | Update strategy | 5.1 | README/release documentation and optional in-app behavior |
| REQ-010 | Packaged smoke tests | 1.2, 4.1 | matrix smoke commands and artifact assertions |
| REQ-011 | Repository governance | 5.2 | license, security, templates, ownership, support policy |
| REQ-012 | Version synchronization | 3.2 | version verification script used by CI/release |
| REQ-013 | No stale folder paths | 3.3 | maintained path scan with no old `sidecar/` build references |
