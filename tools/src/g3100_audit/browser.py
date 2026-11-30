"""Read fixed router settings in an authenticated, verified browser session."""

from __future__ import annotations

import base64
import hashlib
import socket
import ssl
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Callable, Generator
from urllib.parse import urlsplit

from cryptography import x509
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from playwright.sync_api import Error as PlaywrightError, Page, sync_playwright

from .config import Settings

ROOT_HASH = "79210674d8d97b22a837bd5374cbe3234befdd02eaaa36aae83aaabe52827952"
ROUTES = {
    "firmware": "FirmwareUpgrade",
    "remote-admin": "RemoteAdmin",
    "port-forwarding": "FirewallPortForward",
    "dmz": "FirewallDmz",
    "upnp": "Upnp",
}


class BrowserAuditError(RuntimeError):
    pass


def gateway_pin(settings: Settings) -> str:
    if not settings.tls_verify or urlsplit(settings.base_url).scheme != "https":
        raise BrowserAuditError("Router checks require verified HTTPS.")
    root = Path(__file__).with_name("verizon-fios-root-ca.pem")
    try:
        pem = root.read_text(encoding="ascii")
        der = ssl.PEM_cert_to_DER_cert(pem)
        if hashlib.sha256(der).hexdigest() != ROOT_HASH:
            raise BrowserAuditError("Bundled router CA certificate has an unexpected fingerprint.")
        context = ssl.create_default_context(cadata=pem)
        address = urlsplit(settings.base_url)
        with socket.create_connection(
            (settings.router_host(), address.port or 443),
            timeout=settings.request_timeout_seconds,
        ) as raw:
            with context.wrap_socket(raw, server_hostname="myfiosgateway.com") as connection:
                certificate = connection.getpeercert(binary_form=True)
        public_key = x509.load_der_x509_certificate(certificate).public_key()
        spki = public_key.public_bytes(Encoding.DER, PublicFormat.SubjectPublicKeyInfo)
        return "--ignore-certificate-errors-spki-list=" + base64.b64encode(
            hashlib.sha256(spki).digest()
        ).decode("ascii")
    except (OSError, ValueError, ssl.SSLError) as exc:
        raise BrowserAuditError(f"Could not verify the router certificate: {exc}") from exc


LOGIN_STATUS = """async () => {
    if (!location.hash || location.hash.startsWith('#/login')) return false;
    try {
        const status = await fetch('/loginStatus.cgi', {cache: 'no-store'});
        const data = await status.json();
        const keep = await fetch('/cgi/cgi_login_keep.js', {cache: 'no-store'});
        return status.ok && String(data.islogin) === '1' && !!data.token && keep.ok;
    } catch { return false; }
}"""

READ_ROUTE = """async ({route, check}) => {
    const app = document.querySelector('#app')?.__vue__;
    if (!app || !app.$router || !app.$store) throw new Error('Unsupported router interface');
    if (app.$route.name !== route) await app.$router.push({name: route});
    if (app.$route.name !== route) throw new Error('Router page did not load');
    const cfg = app.$store.getters.getCfg;
    const rod = app.$store.getters.getROD;
    if (check === 'firmware') return {version: rod('router_version')};
    if (check === 'remote-admin') return {ipv4: cfg('https_ipv4_enable'), ipv6: cfg('https_ipv6_enable')};
    if (check === 'dmz') return {ipv4: cfg('firewall_dmz_enable'), ipv6: cfg('firewall_dmz6_enable')};
    if (check === 'upnp') return {enabled: cfg('upnp_enable')};
    const data = rod('portforwardings');
    return {count: Array.isArray(data?.portforwardings) ? data.portforwardings.length : null};
}"""

NAVIGATE_ROUTE = """async (route) => {
    const app = document.querySelector('#app')?.__vue__;
    if (!app || !app.$router) throw new Error('Unsupported router interface');
    if (app.$route.name !== route) await app.$router.push({name: route});
    if (app.$route.name !== route) throw new Error('Router page did not load');
}"""


def minimize_browser(page: Page) -> None:
    session = page.context.new_cdp_session(page)
    try:
        window_id = session.send("Browser.getWindowForTarget")["windowId"]
        session.send("Browser.setWindowBounds", {
            "windowId": window_id, "bounds": {"windowState": "minimized"},
        })
    finally:
        session.detach()


@contextmanager
def authenticated_page(settings: Settings, notify: Callable[[str], None]) -> Generator[Page, None, None]:
    settings.ensure_private_router()
    pin = gateway_pin(settings)
    origin = urlsplit(settings.base_url)
    try:
        with sync_playwright() as runtime:
            browser = None
            for channel in ("chrome", "msedge"):
                try:
                    browser = runtime.chromium.launch(channel=channel, headless=False, args=[pin])
                    break
                except PlaywrightError:
                    continue
            if browser is None:
                raise BrowserAuditError("Install Google Chrome or Microsoft Edge to sign in to the router.")
            try:
                context = browser.new_context()
                try:
                    def restrict(route: Any) -> None:
                        target = urlsplit(route.request.url)
                        if (target.scheme, target.netloc) == (origin.scheme, origin.netloc):
                            route.continue_()
                        else:
                            route.abort()

                    context.route("**/*", restrict)
                    page = context.new_page()
                    page.goto(settings.base_url, wait_until="domcontentloaded",
                              timeout=settings.request_timeout_seconds * 1000)
                    notify("Sign in to the router in the browser window. Do not enter your password in this app.")
                    deadline = time.monotonic() + settings.browser_login_timeout_seconds
                    while time.monotonic() < deadline:
                        try:
                            if page.evaluate(LOGIN_STATUS):
                                break
                        except PlaywrightError as exc:
                            if "Execution context was destroyed" not in str(exc):
                                raise
                        page.wait_for_timeout(500)
                    else:
                        raise BrowserAuditError("Router login timed out.")
                    yield page
                finally:
                    context.close()
            finally:
                browser.close()
    except PlaywrightError as exc:
        raise BrowserAuditError(f"Router browser audit failed: {exc}") from exc


def read_settings(
    settings: Settings, checks: list[str], notify: Callable[[str], None],
    on_result: Callable[[str, Any], None] | None = None,
) -> dict[str, Any]:
    results: dict[str, Any] = {}
    with authenticated_page(settings, notify) as page:
        minimize_browser(page)
        for check in checks:
            if check not in ROUTES:
                continue
            notify(f"Checking {check}")
            if not page.evaluate(LOGIN_STATUS):
                raise BrowserAuditError("Router session expired during the audit.")
            results[check] = page.evaluate(READ_ROUTE, {"route": ROUTES[check], "check": check})
            if on_result is not None:
                on_result(check, results[check])
    return results


def open_settings(
    settings: Settings, check: str, notify: Callable[[str], None], ready: Callable[[], None],
) -> None:
    if check not in ROUTES:
        raise BrowserAuditError("No router settings page is available for this step.")
    with authenticated_page(settings, notify) as page:
        page.evaluate(NAVIGATE_ROUTE, ROUTES[check])
        ready()
        while not page.is_closed():
            try:
                page.wait_for_timeout(500)
            except PlaywrightError:
                if not page.is_closed():
                    raise
