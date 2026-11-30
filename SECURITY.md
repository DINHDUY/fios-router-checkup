# Security Policy

## Supported Versions

Security fixes are provided for the latest published GitHub release. Older
versions may not receive fixes.

## Reporting a Vulnerability

Do not publish router credentials or proof of active exploitation in a public
issue. Report suspected vulnerabilities privately to the repository maintainers
through GitHub Security Advisories:

1. Open the repository's Security tab.
2. Select **Advisories**.
3. Choose **Report a vulnerability**.

Include the affected release, operating system, reproduction steps, and impact.
Redact passwords, certificates, private keys, router identifiers, and personal
network details.

## Security Boundaries

The app is intended to inspect and document local G3100 settings read-only.
It must not collect router passwords, modify router configuration, reboot a
router, execute arbitrary commands, or scan targets outside private networks
without a separate security review.
