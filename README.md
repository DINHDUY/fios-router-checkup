# Fios Router Checkup

A desktop app for reviewing the security configuration of a Verizon Fios G3100
router. It organizes a seven-step checkup, explains findings, records notes, and
exports a report without changing router settings.

## Why

Weak or forgotten router settings can expose devices and allow unauthorized
changes. Remote administration, reused passwords, outdated firmware,
port-forwarding rules, DMZ hosts, and UPnP can all increase risk. This app helps
you inspect those areas and gives practical guidance for reducing exposure.

The app is read-only: it does not change configuration, reboot the router,
crack passwords, exploit vulnerabilities, or disable security controls.

## How

1. Open the app and select a checkup step.
2. Use **How-to** to find the printed router admin password and open the router
   sign-in page.
3. Review a step, enter results manually, or use the automated check.
4. Add optional notes and select **Mark passed**, **Mark failed**, or leave a
   step unreviewed.
5. Use **View report** to review, print, or export the final Markdown or JSON
   report.

The app never asks you to enter the router password in the audit interface.
Use a Chrome or Edge browser for the temporary sign-in window when running
automated checks.

![Fios Router Checkup app showing the seven-step checkup](public/g3100-audit-app.png)

## Automated audit

**Run automated check** opens a temporary browser for router sign-in. After you
sign in, the app reads:

- Router firmware
- Remote administration
- Port-forwarding rules
- DMZ host status
- UPnP status

The app does not update settings or reboot the router. It opens one step at a
time while checks run and highlights failed checks or items that need review.
Interrupted checks are not reported as passed.

Starting another automated check clears previous automatic results, the recorded
software version, and rule count. It keeps manual notes and manual-only steps.

## Manual audit

The seven-step checkup is also available for manual use:

1. **Router software** — record the firmware version and compare it with the
   latest Verizon-provided version.
2. **Remote access** — check whether the router can be managed from outside the
   home.
3. **Port forwarding** — review rules that expose devices or services.
4. **DMZ host** — check for an exposed device.
5. **UPnP** — review settings that allow devices to open connections.
6. **Extra connection check** — optionally have a network-experienced person
   review open ports.
7. **Save and check again** — after any authorized changes, save and recheck
   critical settings.

For the first five steps, **Take me there** opens the relevant router settings
page in a separate browser. Make changes in the router interface yourself; this
app does not apply them.

## Development

Source-code setup, build commands, testing, and release instructions are in
[CONTRIBUTING.md](CONTRIBUTING.md). The automation design is documented in
[docs/001-automation-plan.md](docs/001-automation-plan.md).

## Updates

Release installers are distributed manually through GitHub Releases. Download the
installer for the operating system and architecture you use, verify the
SHA-256 checksum in the matching `SHA256SUMS-*.txt` file, and install it with
the same administrative approval process used for other desktop software.
Automatic in-app updates are not enabled.
