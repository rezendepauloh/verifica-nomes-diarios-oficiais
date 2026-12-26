# -*- coding: utf-8 -*-
"""Testes unitários da fundação FastAPI (Fase 1: health, auth Fail-Closed, headers e shell web)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from src.api.main import create_app


def test_health_and_security_headers(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        resp = client.get("/api/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "ok"
        assert body["auth_required"] is False
        assert resp.headers.get("X-Content-Type-Options") == "nosniff"
        assert resp.headers.get("X-Frame-Options") == "SAMEORIGIN"


def test_index_and_static_assets(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        resp_html = client.get("/")
        assert resp_html.status_code == 200
        assert "Verifica Diários" in resp_html.text

        resp_css = client.get("/css/app.css")
        assert resp_css.status_code == 200
        assert "--bg-base" in resp_css.text

        resp_js = client.get("/js/app.js")
        assert resp_js.status_code == 200
        assert "apiRequest" in resp_js.text


def test_auth_login_logout_flow(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "true")
    monkeypatch.setenv("APP_ADMIN_PASSWORD", "super-secret-test-pass")
    monkeypatch.delenv("APP_API_TOKEN", raising=False)

    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        status_before = client.get("/api/auth/status").json()
        assert status_before["auth_required"] is True
        assert status_before["authenticated"] is False

        bad_login = client.post("/api/auth/login", json={"password": "wrong"})
        assert bad_login.status_code == 401

        ok_login = client.post("/api/auth/login", json={"password": "super-secret-test-pass"})
        assert ok_login.status_code == 200
        assert ok_login.json()["authenticated"] is True
        assert "vdo_session" in ok_login.cookies
        assert "vdo_csrf" in ok_login.cookies

        status_after = client.get("/api/auth/status").json()
        assert status_after["authenticated"] is True

        logout_resp = client.post("/api/auth/logout")
        assert logout_resp.status_code == 200
        assert logout_resp.json()["authenticated"] is False


def test_auth_fail_closed_when_secrets_missing(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "true")
    monkeypatch.delenv("APP_ADMIN_PASSWORD", raising=False)
    monkeypatch.delenv("APP_API_TOKEN", raising=False)

    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        resp = client.post("/api/auth/login", json={"password": "anything"})
        assert resp.status_code == 503


def test_pwa_manifest_sw_and_icon(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        r_man = client.get("/manifest.webmanifest")
        assert r_man.status_code == 200
        assert r_man.json()["display"] == "standalone"

        r_sw = client.get("/sw.js")
        assert r_sw.status_code == 200
        assert r_sw.headers.get("Service-Worker-Allowed") == "/"
        assert "CACHE_STATIC" in r_sw.text

        r_icon = client.get("/icon.svg")
        assert r_icon.status_code == 200
        assert "<svg" in r_icon.text

        r_fav = client.get("/favicon.ico")
        assert r_fav.status_code == 200


def test_responsive_layout_shell_and_assets(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        html = client.get("/").text
        assert "viewport-fit=cover" in html
        assert 'id="sidebar-backdrop"' in html
        assert 'id="sidebar-close"' in html
        assert 'id="bottom-nav"' in html

        css = client.get("/css/app.css").text
        assert "@media (max-width: 1024px)" in css
        assert "@media (max-width: 640px)" in css
        assert ".responsive-cards" in css
        assert ".bottom-nav" in css
        assert "100dvh" in css

        app_js = client.get("/js/app.js").text
        assert "setSidebarDrawerOpen" in app_js
        assert "vdo:close-drawer" in app_js

        dash_js = client.get("/js/views/dashboard.js").text
        assert "responsive-cards" in dash_js
        assert 'data-label="Nome"' in dash_js

        editais_js = client.get("/js/views/editais.js").text
        assert "responsive-cards" in editais_js
        assert "form-grid-2" in editais_js
        assert "grid-template-columns:" not in editais_js

        cfg_js = client.get("/js/views/configuracoes.js").text
        assert "responsive-cards" in cfg_js
        assert "form-grid-2" in cfg_js
        assert "grid-template-columns:" not in cfg_js

        sw_js = client.get("/sw.js").text
        assert 'vdo-static-v19' in sw_js


def test_gzip_compression_and_exclusions(monkeypatch):
    from fastapi.responses import Response

    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)

    @app.get("/api/_test-pdf-payload")
    def _test_pdf_payload():
        return Response(content=b"%PDF-1.4\n" + b"0" * 4096, media_type="application/pdf")

    with TestClient(app) as client:
        # Assets estáticos grandes (> 1 KB) devem vir comprimidos com gzip quando suportado
        r_css = client.get("/css/app.css", headers={"Accept-Encoding": "gzip"})
        assert r_css.status_code == 200
        assert r_css.headers.get("content-encoding") == "gzip"
        assert "Accept-Encoding" in r_css.headers.get("vary", "")
        assert r_css.headers.get("X-Content-Type-Options") == "nosniff"
        assert r_css.headers.get("X-Frame-Options") == "SAMEORIGIN"
        assert "--bg-base" in r_css.text

        r_js = client.get("/js/views/editais.js", headers={"Accept-Encoding": "gzip"})
        assert r_js.status_code == 200
        assert r_js.headers.get("content-encoding") == "gzip"

        # Sem Accept-Encoding: gzip -> resposta sem compressão
        r_plain = client.get("/css/app.css", headers={"Accept-Encoding": "identity"})
        assert r_plain.status_code == 200
        assert r_plain.headers.get("content-encoding") is None

        # Respostas pequenas (< 1000 bytes), como /api/health, não devem ser comprimidas
        r_health = client.get("/api/health", headers={"Accept-Encoding": "gzip"})
        assert r_health.status_code == 200
        assert r_health.headers.get("content-encoding") is None

        # PDFs já são comprimidos internamente e devem ser excluídos do gzip
        r_pdf = client.get("/api/_test-pdf-payload", headers={"Accept-Encoding": "gzip"})
        assert r_pdf.status_code == 200
        assert r_pdf.headers.get("content-encoding") is None
