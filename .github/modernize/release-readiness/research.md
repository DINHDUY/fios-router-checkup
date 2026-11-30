# Release Readiness Research

## macOS signing

- **Decision**: Require a Developer ID certificate, Apple API credentials or app-specific notarization credentials, and a stapled artifact for public releases.
- **Rationale**: Ad-hoc signatures do not provide user trust or notarization.
- **Alternatives considered**: Continue ad-hoc signing was rejected because it does not meet public macOS distribution expectations.

## Windows signing

- **Decision**: Require Authenticode signing for MSI and NSIS release assets.
- **Rationale**: Unsigned installers can trigger SmartScreen and publisher warnings.
- **Alternatives considered**: Azure Trusted Signing or an existing EV/OV certificate are implementation options to be selected by the maintainer.

## Update strategy

- **Decision**: Start with a documented manual-download release policy; do not add automatic updates until signing and release provenance are stable.
- **Rationale**: This delivers the smallest secure step and avoids an unsafe or unauthenticated updater.
- **Alternatives considered**: Tauri updater integration was deferred because it requires signer keys, endpoint policy, rollout/revoke behavior, and end-to-end tests.

## Missing repository artifacts

- **Decision**: Use the repository modernization-plan convention under `.github/modernize/release-readiness/`.
- **Rationale**: This keeps planning artifacts discoverable and separate from user-facing documentation.
- **Alternatives considered**: A feature-specific spec or constitution was not found, so this review plan supplies explicit requirements and traceability.
