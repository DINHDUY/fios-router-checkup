# Fios Router Checkup — Automation Plan

Status: draft. Builds on the manual guided checklist in `src/steps.ts` and the
authenticated-browser pattern in `../ai-fios` (`src/fios_analyzer/browser_auth.py`).

## Goal

Run the G3100 internal audit automatically: read firmware, remote administration,
port forwarding, DMZ host, UPnP, and the optional local port check, then apply
approved changes and re-verify. The desktop app stays the UI; a self-contained
tools package does the router work.

## Architecture

```text
ai-fios-audit/
  src/                  # React UI (existing)
  src-tauri/            # Tauri shell (existing)
  tools/                # NEW: self-contained Python package (built artifact)
    pyproject.toml
    src/g3100_audit/
      __init__.py
      config.py         # settings, private-URL guard (reuse ai-fios pattern)
      browser_auth.py    # interactive login, private profile, TLS pin
      router_client.py   # fixed read/write operations, no crawling
      audit.py          # check orchestration + findings
      cli.py             # `g3100-audit` entry: audit, apply, verify
    tests/
  docs/001-automation-plan.md
```

The tools package is a standalone Python package (uv-managed, Python 3.12), built into a
platform-specific executable (PyInstaller or uv standalone) and bundled as a Tauri
external binary. The installed app never requires a separate Python install or the
`ai-fios` checkout.

## Contract (tools ↔ Tauri)

Versioned JSON-over-stdio protocol, one request per line:

```json
{"op": "audit", "router": "https://192.168.1.1", "checks": ["firmware","remote-admin","port-forwarding","dmz","upnp","port-check"]}
```

Responses: `{"type":"progress","step":...,"message":...}`,
`{"type":"finding","check":...,"status":"pass|fail|skip|unknown","detail":...}`,
`{"type":"proposed","changes":[...]}`, `{"type":"done","report":{...}}`,
`{"type":"error","message":...}`.

Only fixed operations are exposed — no arbitrary URLs, no arbitrary commands.

## Steps

1. **Discover router interfaces** (live, authorized, firmware 3.8.0.2): firmware
   read, remote-admin read/write, port-forwarding list/delete, DMZ read/write,
   UPnP read/write, reboot. Record sanitized fixtures; mark unsupported as
   `unknown`, never guess.
2. **Implement the package**: reuse ai-fios patterns (private-URL guard, TLS
   pin, browser-owned login, private profile `0700`). No passwords in logs,
   fixtures, or reports.
3. **Automate inspection**: read firmware + settings; optional port check
   (`nmap -Pn -p 80,443,8080,8443,22,23 192.168.1.1`) with timeouts.
4. **Propose + apply**: present exact changes; require per-change approval;
   apply only approved changes; re-read after each write.
5. **Save/reboot/verify**: explicit approval for reboot; wait for reconnection;
   re-check critical settings; report incomplete verification honestly.
6. **Integrate**: Tauri external-binary bridge, React progress/errors, Markdown/JSON
   exports unchanged.
7. **Validate**: fixture tests (auth failure, parsing, approval, writes,
   port-check, reboot recovery); packaged-app smoke test; opt-in live test;
   update README + Makefile.

## Completion criteria

- Installed app runs supported checks using only its bundled tools executable.
- Only approved changes are applied; each is verified by re-read.
- Report distinguishes pass / fail / skip / unsupported / unknown.
- No secrets in logs, fixtures, or reports.
