# -*- coding: utf-8 -*-
"""Testes unitários da API de Configurações (Fase 3)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from src.api.main import create_app
from src.database import record_scan_execution


def test_config_names_sources_and_schedule_crud(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)

    with TestClient(app) as client:
        # Popula histórico de varredura para garantir serialização das colunas reais
        record_scan_execution("manual_painel", 2, True, "OK")

        # 1. Overview inicial
        ov = client.get("/api/config/overview")
        assert ov.status_code == 200
        assert "names" in ov.json()
        assert "sources" in ov.json()
        assert "schedule" in ov.json()
        assert len(ov.json()["scan_history"]) >= 1

        # 2. CRUD de Nomes
        r_add = client.post(
            "/api/config/names",
            json={"name": "Candidato API Teste", "phone": "67999990000", "callmebot_apikey": "123456"},
        )
        assert r_add.status_code == 200

        names = client.get("/api/config/overview").json()["names"]
        created = next(n for n in names if n["name"] == "Candidato API Teste")
        assert created["has_apikey"] is True

        r_upd = client.put(
            f"/api/config/names/{created['id']}",
            json={"name": "Candidato API Atualizado", "phone": "67988887777", "active": False},
        )
        assert r_upd.status_code == 200

        r_del = client.delete(f"/api/config/names/{created['id']}")
        assert r_del.status_code == 200

        # 3. CRUD de Fontes
        r_src = client.post(
            "/api/config/sources",
            json={
                "slug": "fonte_api_teste",
                "name": "Fonte API Teste",
                "url": "https://example.org/diario",
                "description": "Teste",
            },
        )
        assert r_src.status_code == 200

        sources = client.get("/api/config/overview").json()["sources"]
        created_src = next(s for s in sources if s["slug"] == "fonte_api_teste")
        assert client.delete(f"/api/config/sources/{created_src['id']}").status_code == 200

        # 4. Agendamento
        r_sched = client.put(
            "/api/config/schedule",
            json={"enabled": True, "days_of_week": ["mon", "wed", "fri"], "times": ["08:00", "18:00"]},
        )
        assert r_sched.status_code == 200
        assert r_sched.json()["saved"] is True

        # 5. Teste WhatsApp (mockado)
        monkeypatch.setattr(
            "src.api.routers.configuracoes.test_callmebot_connection",
            lambda phone, apikey: (True, "OK"),
        )
        r_wa = client.post(
            "/api/config/names/test-whatsapp",
            json={"phone": "67999990000", "apikey": "123456"},
        )
        assert r_wa.status_code == 200
        assert r_wa.json()["ok"] is True
