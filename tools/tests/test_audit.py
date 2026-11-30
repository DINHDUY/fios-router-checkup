import json
import threading
from contextlib import contextmanager, nullcontext
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace

import pytest
from playwright.sync_api import Error as PlaywrightError, sync_playwright

from g3100_audit.audit import run_audit
from g3100_audit.browser import (
    LOGIN_STATUS, READ_ROUTE, BrowserAuditError, minimize_browser, open_settings, read_settings,
)
from g3100_audit.cli import main
from g3100_audit.config import Settings, RouterUrlError


def test_private_router_guard():
    s = Settings(base_url="https://192.168.1.1")
    s.ensure_private_router()


def test_public_router_refused():
    s = Settings(base_url="https://8.8.8.8")
    try:
        s.ensure_private_router()
        assert False, "should refuse public host"
    except RouterUrlError:
        pass


def test_router_findings_and_manual_review():
    s = Settings(base_url="https://192.168.1.1")
    values = {
        "firmware": {"version": "3.8.0.2"},
        "remote-admin": {"ipv4": "0", "ipv6": "1"},
        "dmz": {"ipv4": "0", "ipv6": "0"},
        "upnp": {"enabled": None},
        "port-forwarding": {"count": 2},
    }
    result = run_audit(s, list(values), lambda m: None, lambda *_: values)
    assert result.firmware == "3.8.0.2"
    assert result.rules_left == 2
    assert {f.check: f.status for f in result.findings} == {
        "firmware": "unknown", "remote-admin": "fail", "dmz": "pass",
        "upnp": "unknown", "port-forwarding": "unknown",
    }


def test_missing_settings_are_not_assumed_safe():
    settings = Settings(base_url="https://192.168.1.1")
    values = {"dmz": {"ipv4": "0"}, "upnp": {"enabled": "1"}, "port-forwarding": {"count": 0}}
    result = run_audit(settings, list(values), lambda m: None, lambda *_: values)
    assert {f.check: f.status for f in result.findings} == {
        "dmz": "unknown", "upnp": "fail", "port-forwarding": "pass"
    }


def test_browser_auth_and_route_reads():
    with sync_playwright() as runtime:
        try:
            browser = runtime.chromium.launch(channel="chrome", headless=True)
        except PlaywrightError:
            pytest.skip("Google Chrome is required for the browser integration test")
        try:
            page = browser.new_page()
            page.set_content("""<div id="app"></div><script>
              location.hash = '#/dashboard';
              window.loggedIn = false;
              window.fetch = async path => path.includes('loginStatus')
                ? {ok: true, json: async () => ({islogin: window.loggedIn ? '1' : '0', token: 'test'})}
                : {ok: true};
              const app = {$route: {name: ''}, $store: {getters: {
                getCfg: name => ({upnp_enable: '0'})[name],
                getROD: name => ({portforwardings: {portforwardings: [{}, {}]}})[name]
              }}};
              app.$router = {push: async ({name}) => {app.$route.name = name;}};
              document.querySelector('#app').__vue__ = app;
            </script>""")
            assert page.evaluate(LOGIN_STATUS) is False
            page.evaluate("() => { window.loggedIn = true; }")
            assert page.evaluate(LOGIN_STATUS) is True
            assert page.evaluate(READ_ROUTE, {"route": "Upnp", "check": "upnp"}) == {"enabled": "0"}
            assert page.evaluate(READ_ROUTE, {"route": "FirewallPortForward", "check": "port-forwarding"}) == {"count": 2}
        finally:
            browser.close()


def test_minimize_browser_targets_only_the_audit_window():
    calls = []

    class Session:
        def send(self, command, params=None):
            calls.append((command, params))
            return {"windowId": 42}

        def detach(self):
            calls.append(("detach", None))

    session = Session()
    page = SimpleNamespace(context=SimpleNamespace(new_cdp_session=lambda _: session))
    minimize_browser(page)
    assert calls == [
        ("Browser.getWindowForTarget", None),
        ("Browser.setWindowBounds", {"windowId": 42, "bounds": {"windowState": "minimized"}}),
        ("detach", None),
    ]


@pytest.mark.parametrize("check,route", [
    ("firmware", "FirmwareUpgrade"),
    ("remote-admin", "RemoteAdmin"),
    ("port-forwarding", "FirewallPortForward"),
    ("dmz", "FirewallDmz"),
    ("upnp", "Upnp"),
])
def test_open_settings_navigates_after_login_and_keeps_window_until_closed(monkeypatch, check, route):
    with sync_playwright() as runtime:
        try:
            browser = runtime.chromium.launch(channel="chrome", headless=True)
        except PlaywrightError:
            pytest.skip("Google Chrome is required for the browser integration test")
        try:
            page = browser.new_page()
            page.set_content("""<div id="app"></div><script>
              const app = {$route: {name: ''}};
              app.$router = {push: async ({name}) => {app.$route.name = name;}};
              document.querySelector('#app').__vue__ = app;
            </script>""")
            monkeypatch.setattr("g3100_audit.browser.authenticated_page", lambda *_: nullcontext(page))
            seen = []

            def ready():
                seen.append(page.evaluate("() => document.querySelector('#app').__vue__.$route.name"))
                assert not page.is_closed()
                page.evaluate("() => setTimeout(() => window.close(), 100)")

            open_settings(Settings(), check, lambda _: None, ready)
            assert seen == [route]
            assert page.is_closed()
        finally:
            browser.close()


def test_open_settings_rejects_unknown_checks():
    with pytest.raises(BrowserAuditError, match="No router settings page"):
        open_settings(Settings(), "port-check", lambda _: None, lambda: None)


def test_read_only_audit_with_browser(monkeypatch):
    class RouterHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/loginStatus.cgi":
                body = b'{"islogin":"1","token":"test"}'
            elif self.path == "/cgi/cgi_login_keep.js":
                body = b""
            else:
                body = b"""<div id="app"></div><script>
                    location.hash = '#/dashboard';
                    const cfg = {https_ipv4_enable: '0', https_ipv6_enable: '0',
                        firewall_dmz_enable: '0', firewall_dmz6_enable: '0', upnp_enable: '1'};
                    const rod = {router_version: '3.8.0.2',
                        portforwardings: {portforwardings: []}};
                    const app = {$route: {name: ''}, $store: {getters: {
                        getCfg: key => cfg[key], getROD: key => rod[key]
                    }}};
                    app.$router = {push: async ({name}) => {app.$route.name = name;}};
                    document.querySelector('#app').__vue__ = app;
                </script>"""
            self.send_response(200)
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), RouterHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as runtime:
            class HeadlessChromium:
                def launch(self, channel, headless, args):
                    return runtime.chromium.launch(channel=channel, headless=True)

            events = []
            monkeypatch.setattr("g3100_audit.browser.gateway_pin", lambda settings: "")
            monkeypatch.setattr("g3100_audit.browser.minimize_browser", lambda page: events.append(("minimize", page.evaluate(LOGIN_STATUS))))
            monkeypatch.setattr(
                "g3100_audit.browser.sync_playwright",
                lambda: nullcontext(SimpleNamespace(chromium=HeadlessChromium())),
            )
            settings = Settings(base_url=f"http://127.0.0.1:{server.server_port}")
            checks = ["firmware", "remote-admin", "port-forwarding", "dmz", "upnp"]
            result = run_audit(settings, checks, lambda message: events.append(("progress", message)),
                               read_settings, lambda finding, _: events.append(("finding", finding.check)))
            assert result.firmware == "3.8.0.2"
            assert result.rules_left == 0
            assert {f.check: f.status for f in result.findings} == {
                "firmware": "unknown", "remote-admin": "pass", "port-forwarding": "pass",
                "dmz": "pass", "upnp": "fail",
            }
            assert [value for kind, value in events if kind == "finding"] == checks
            assert events.index(("minimize", True)) < events.index(("progress", "Checking firmware"))
            for check in checks:
                assert events.index(("progress", f"Checking {check}")) < events.index(("finding", check))

            from g3100_audit.browser import authenticated_page

            opened = []

            @contextmanager
            def observe_page(*args):
                with authenticated_page(*args) as page:
                    opened.append(page)
                    yield page

            def ready():
                page = opened[0]
                assert page.evaluate(LOGIN_STATUS) is True
                assert page.evaluate("() => document.querySelector('#app').__vue__.$route.name") == "Upnp"
                page.close()

            monkeypatch.setattr("g3100_audit.browser.authenticated_page", observe_page)
            open_settings(settings, "upnp", lambda _: None, ready)
            assert opened[0].is_closed()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def test_cli_reports_browser_errors(monkeypatch, capsys):
    from g3100_audit.browser import BrowserAuditError

    def fail(*args, **kwargs):
        raise BrowserAuditError("login timed out")

    monkeypatch.setattr("g3100_audit.cli.run_audit", fail)
    monkeypatch.setattr("sys.argv", ["g3100-audit", "--router", "https://192.168.1.1"])
    assert main() == 1
    message = json.loads(capsys.readouterr().out)
    assert message["type"] == "error"
    assert "login timed out" in message["message"]


def test_cli_open_check_reports_ready_then_finishes(monkeypatch, capsys):
    def open_page(settings, check, notify, ready):
        assert check == "upnp"
        notify("Sign in")
        ready()

    monkeypatch.setattr("g3100_audit.cli.open_settings", open_page)
    monkeypatch.setattr("sys.argv", ["g3100-audit", "--open-check", "upnp"])
    assert main() == 0
    messages = [json.loads(line) for line in capsys.readouterr().out.splitlines()]
    assert [message["type"] for message in messages] == ["progress", "progress", "done"]
    assert messages[1]["stage"] == "ready"


def test_cli_reports_invalid_router(monkeypatch, capsys):
    monkeypatch.setattr("sys.argv", ["g3100-audit", "--router", "https://8.8.8.8"])
    assert main() == 1
    assert json.loads(capsys.readouterr().out)["type"] == "error"
