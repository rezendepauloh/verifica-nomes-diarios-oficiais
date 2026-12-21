# -*- coding: utf-8 -*-
"""Testes unitários da API do Dashboard e controle de varredura (Fase 2)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from src.api.main import create_app
from src.database import save_occurrence


def test_dashboard_summary_and_bulk_status(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    save_occurrence(
        "Maria Teste",
        "DOM-CG",
        "15/10/2026",
        "https://example.org/diario.pdf",
        "Nomeação de Maria Teste no diário.",
    )

    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        resp = client.get("/api/dashboard/summary")
        assert resp.status_code == 200
        body = resp.json()
        assert body["metrics"]["total"] >= 1
        assert body["metrics"]["pendentes"] >= 1
        assert len(body["occurrences"]) >= 1

        first = body["occurrences"][0]
        assert "#search=" in first["link_highlight"]

        patch_resp = client.patch(
            "/api/dashboard/occurrences/status",
            json={"ids": [first["id"]], "status": "Lido"},
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["updated"] == 1

        after = client.get("/api/dashboard/summary").json()
        updated_item = next(x for x in after["occurrences"] if x["id"] == first["id"])
        assert updated_item["status"] == "Lido"


def test_dashboard_scan_endpoints(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    monkeypatch.setattr("src.api.routers.dashboard.check_scan_running", lambda: False)
    monkeypatch.setattr("src.api.routers.dashboard.read_last_log_lines", lambda n=100: "log line 1")

    spawned = []

    class DummyProc:
        pass

    def fake_popen(cmd):
        spawned.append(cmd)
        return DummyProc()

    monkeypatch.setattr("src.api.routers.dashboard.subprocess.Popen", fake_popen)

    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        st = client.get("/api/dashboard/scan/status")
        assert st.status_code == 200
        assert st.json()["running"] is False
        assert "log line 1" in st.json()["logs"]

        start = client.post(
            "/api/dashboard/scan",
            json={"selected_sources": {"dom_cg": True}, "active_names": ["Maria Teste"]},
        )
        assert start.status_code == 200
        assert start.json()["started"] is True
        assert len(spawned) == 1
        assert "src/run_scan.py" in spawned[0]


def test_dashboard_requires_auth_when_enabled(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "true")
    monkeypatch.setenv("APP_ADMIN_PASSWORD", "secret-dash-pass")

    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        unauth = client.get("/api/dashboard/summary")
        assert unauth.status_code == 401
