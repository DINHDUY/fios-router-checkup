"""Audit orchestration: fixed checks, no arbitrary URLs."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable

from .browser import read_settings
from .config import Settings

CHECKS = ("firmware", "remote-admin", "port-forwarding", "dmz", "upnp", "port-check")


@dataclass
class Finding:
    check: str
    status: str  # pass | fail | skip | unknown
    detail: str = ""


@dataclass
class AuditResult:
    findings: list[Finding] = field(default_factory=list)
    firmware: str = ""
    rules_left: int | None = None

    def add(self, check: str, status: str, detail: str = "") -> None:
        self.findings.append(Finding(check=check, status=status, detail=detail))


def run_audit(
    settings: Settings,
    checks: list[str],
    notify: Callable[[str], None],
    browser_factory: Callable[..., dict[str, Any]] = read_settings,
    on_finding: Callable[[Finding, AuditResult], None] | None = None,
) -> AuditResult:
    """Read router settings without changing them."""
    result = AuditResult()
    router_checks = [check for check in checks if check in CHECKS and check != "port-check"]
    completed: set[str] = set()

    def record(check: str, data: Any) -> None:
        if check in completed:
            return
        completed.add(check)
        if check not in CHECKS:
            result.add(check, "unknown", "unsupported check")
        elif check == "port-check":
            result.add("port-check", "skip", "optional; not run by default")
        elif not isinstance(data, dict):
            result.add(check, "unknown", "Router did not return this setting; review manually.")
        elif check == "firmware":
            version = data.get("version")
            if isinstance(version, str) and version.strip():
                result.firmware = version.strip()
                result.add(check, "unknown", "Firmware version recorded; review whether it is current.")
            else:
                result.add(check, "unknown", "Firmware version unavailable; review manually.")
        elif check == "port-forwarding":
            count = data.get("count")
            if type(count) is int and count >= 0:
                result.rules_left = count
                result.add(check, "pass" if count == 0 else "unknown",
                           f"{count} configurable rules; review whether they are necessary.")
            else:
                result.add(check, "unknown", "Port forwarding rules unavailable; review manually.")
        else:
            keys = ("enabled",) if check == "upnp" else ("ipv4", "ipv6")
            flags = [data.get(key) for key in keys]
            if any(flag not in ("0", "1") for flag in flags):
                result.add(check, "unknown", "Router setting unavailable; review manually.")
            elif any(flag == "1" for flag in flags):
                result.add(check, "fail", "Enabled.")
            else:
                result.add(check, "pass", "Disabled.")
        if on_finding is not None:
            on_finding(result.findings[-1], result)

    values = browser_factory(settings, router_checks, notify, record) if router_checks else {}
    for check in checks:
        record(check, values.get(check))
    return result
