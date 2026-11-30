# Contributing

## Prerequisites

- Node.js and npm
- Rust and Cargo
- `uv` with Python 3.12
- Chrome or Edge for automated browser checks

The desktop app uses Tauri 2, React, and TypeScript. The Python implementation
in `tools/` provides the read-only router audit executable.

## Install

```sh
npm install
```

Keep the Tauri JavaScript packages and their corresponding Rust crates on the
same major and minor versions when updating dependencies.

## Develop

```sh
make dev
```

This rebuilds the platform executable in `tools/` and starts the Tauri app.
Smaller windows remain resizable and may require scrolling.

## Test and check

```sh
make tools-test
make check
```

`make tools-test` runs the Python fixture tests. `make check` builds the frontend
and runs `cargo check`.

## Build

```sh
make tools-build
make tools-executable
make build
```

- `make tools-build` builds the Python wheel.
- `make tools-executable` creates the executable for the current host.
- `make build` rebuilds the executable and packages the Tauri app.

The installed app does not require a separate Python installation.

The Intel macOS release job builds `cryptography` from source with Homebrew
OpenSSL linked statically to avoid conflicting OpenSSL libraries in the
packaged executable.

## Repository layout

```text
src/                    React UI
src-tauri/              Tauri desktop shell
tools/                  Python audit implementation
public/                 Static app assets
docs/                   Design and planning documents
.github/workflows/      CI and release workflows
```

## Safety boundary

Keep automated inspection read-only. Do not add configuration changes, password
collection, router reboot behavior, arbitrary command execution, or live-internet
access to the audit tool without a separate design and security review.

The router URL must remain restricted to private hosts. HTTPS certificates must
be verified against the bundled Fios root certificate before browser identity is
pinned.

## Releases

Run **Build release bundles** from the GitHub Actions tab to download installers
as workflow artifacts. The workflow builds macOS Apple Silicon and Intel DMGs,
Windows x64 MSI and NSIS installers, and Linux x64 DEB, RPM and AppImage packages.

To create a draft GitHub release:

1. Set the app version in `src-tauri/tauri.conf.json` and package versions.
2. Push a matching tag such as `v0.1.0`.
3. Wait for all workflow builds to succeed.
4. Review and publish the generated draft release.

Manual workflow runs only upload artifacts and do not create a release. The
repository must allow GitHub Actions to create releases.

Release builds require repository-protected signing secrets:

- macOS: `MACOS_CERTIFICATE`, `MACOS_CERTIFICATE_PASSWORD`,
  `MACOS_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, and `APPLE_TEAM_ID`
- Windows: `WINDOWS_CERTIFICATE` and `WINDOWS_CERTIFICATE_PASSWORD`

Rotate signing credentials according to the certificate provider's policy.
Never commit certificates, private keys, passwords, or Apple app passwords.

### Release credential runbooks

- [macOS release credentials](docs/macos-release-credentials.md)
- [Windows release credentials](docs/windows-release-credentials.md)
- [GitHub repository release settings](docs/github-release-repository-settings.md)
