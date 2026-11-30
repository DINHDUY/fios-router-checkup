"""JSON-over-stdio protocol for the Tauri bridge."""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from pydantic import ValidationError

from .audit import CHECKS, run_audit
from .browser import BrowserAuditError, ROUTES, open_settings
from .config import RouterUrlError, Settings


def emit(payload: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(payload) + "\n")
    sys.stdout.flush()


def main() -> int:
    parser = argparse.ArgumentParser(description="G3100 audit tool")
    parser.add_argument("--router", default=None, help="router base URL")
    parser.add_argument("--checks", default="firmware,remote-admin,port-forwarding,dmz,upnp")
    parser.add_argument("--open-check", choices=ROUTES, default=None)
    args = parser.parse_args()

    try:
        settings = Settings(base_url=args.router) if args.router else Settings()
        settings.ensure_private_router()
        checks = [c.strip() for c in args.checks.split(",") if c.strip()]
        def progress(message: str) -> None:
            payload: dict[str, Any] = {"type": "progress", "message": message}
            if message.startswith("Checking ") and message[9:] in CHECKS:
                payload["check"] = message[9:]
            emit(payload)

        def finding(item: Any, result: Any) -> None:
            emit({"type": "finding", "check": item.check, "status": item.status,
                  "detail": item.detail, "firmware": result.firmware, "rules_left": result.rules_left})

        if args.open_check:
            open_settings(settings, args.open_check, progress,
                          lambda: emit({"type": "progress", "stage": "ready", "message": "Router page opened."}))
            emit({"type": "done", "report": {}})
            return 0

        result = run_audit(settings, checks, progress, on_finding=finding)
    except (ValidationError, RouterUrlError, BrowserAuditError) as exc:
        emit({"type": "error", "message": str(exc)})
        return 1

    emit({"type": "done", "report": {
        "firmware": result.firmware,
        "rules_left": result.rules_left,
        "findings": [{"check": f.check, "status": f.status, "detail": f.detail} for f in result.findings],
    }})
    return 0


if __name__ == "__main__":
    sys.exit(main())
