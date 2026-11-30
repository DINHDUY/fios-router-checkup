"""Settings for the audit tool. No secret defaults."""

from __future__ import annotations

import ipaddress
import socket
from pathlib import Path
from urllib.parse import urlsplit

from pydantic import BaseModel, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_BASE_URL = "https://192.168.1.1"
PRIVATE_NETWORKS = (
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("100.64.0.0/10"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fe80::/10"),
    ipaddress.ip_network("fc00::/7"),
)


class RouterUrlError(ValueError):
    pass


def host_is_private(host: str) -> bool:
    try:
        addr = ipaddress.ip_address(host)
    except ValueError:
        try:
            addr = ipaddress.ip_address(socket.gethostbyname(host))
        except OSError:
            return False
    return any(addr in net for net in PRIVATE_NETWORKS)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="G3100_", env_file=".env", extra="ignore")

    base_url: str = DEFAULT_BASE_URL
    browser_profile_dir: Path = Path.home() / ".g3100-audit" / "browser-profile"
    request_timeout_seconds: float = 30.0
    browser_login_timeout_seconds: float = 120.0
    tls_verify: bool = True

    @field_validator("base_url")
    @classmethod
    def _url_ok(cls, value: str) -> str:
        parsed = urlsplit(value)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            raise ValueError("base_url must be an http(s) URL")
        return value

    def router_host(self) -> str:
        return urlsplit(self.base_url).hostname or ""

    def ensure_private_router(self) -> None:
        host = self.router_host()
        if not host_is_private(host):
            raise RouterUrlError(f"refusing to talk to non-private host: {host}")
