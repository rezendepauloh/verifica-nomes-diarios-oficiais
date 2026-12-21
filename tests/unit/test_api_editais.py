# -*- coding: utf-8 -*-
"""Testes unitários da API da Central de Editais & Concursos (Fase 4)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from src.api.main import create_app
from src.database import save_cronograma_items, save_edital, save_verticalizado_items


def test_editais_detail_verticalizado_patch_and_ics(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    edital_id = save_edital(
        titulo="Concurso API Teste",
        cargo="Analista",
        banca="Cebraspe",
        ano=2026,
        interessado="Ambos",
        arquivo_nome="edital_teste.pdf",
        arquivo_path="uploads/editais/nao_existe.pdf",
        link_oficial="https://www.cebraspe.org.br/concursos/teste_26",
    )
    save_cronograma_items(
        edital_id,
        [{"evento": "Prova Objetiva", "data_inicio": "20/12/2026", "data_fim": "20/12/2026"}],
    )
    save_verticalizado_items(
        edital_id,
        [{"disciplina": "Direito Constitucional", "topico": "Direitos Fundamentais"}],
    )

    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        # Listagem
        r_list = client.get("/api/editais")
        assert r_list.status_code == 200
        assert any(e["id"] == edital_id for e in r_list.json()["editais"])

        # Detalhes
        r_det = client.get(f"/api/editais/{edital_id}")
        assert r_det.status_code == 200
        body = r_det.json()
        assert len(body["cronograma"]) == 1
        assert len(body["cronograma"][0]["gcal_links"]) >= 1
        assert "calendar.google.com" in body["cronograma"][0]["gcal_links"][0]["url"]
        assert len(body["verticalizado"]) == 1
        topic_id = body["verticalizado"][0]["id"]

        # Patch otimista no Edital Verticalizado
        r_patch = client.patch(
            f"/api/editais/{edital_id}/verticalizado/{topic_id}",
            json={"field": "teoria_concluida", "value": 1},
        )
        assert r_patch.status_code == 200
        assert r_patch.json()["value"] == 1

        after = client.get(f"/api/editais/{edital_id}").json()
        assert after["metricas_estudo"]["teoria"] == 1
        assert after["metricas_estudo"]["percentual_teoria"] == 100.0

        # Exportação .ics
        r_ics = client.get(f"/api/editais/{edital_id}/cronograma.ics")
        assert r_ics.status_code == 200
        assert "BEGIN:VCALENDAR" in r_ics.text

        # Edição de dados do concurso
        r_put = client.put(
            f"/api/editais/{edital_id}",
            json={
                "titulo": "Concurso API Atualizado",
                "cargo": "Auditor",
                "banca": "Cebraspe",
                "ano": 2026,
                "interessado": "Paulo",
                "status": "Em Andamento",
                "link_oficial": "https://www.cebraspe.org.br/concursos/teste_26",
            },
        )
        assert r_put.status_code == 200
        assert r_put.json()["edital"]["titulo"] == "Concurso API Atualizado"

        # Exclusão
        assert client.delete(f"/api/editais/{edital_id}").status_code == 200


def test_editais_upload_rejects_non_pdf(monkeypatch):
    monkeypatch.setenv("APP_AUTH_REQUIRED", "false")
    app = create_app(start_scheduler=False)
    with TestClient(app) as client:
        resp = client.post(
            "/api/editais",
            data={"titulo": "Teste Invalido", "ano": "2026", "interessado": "Paulo"},
            files={"file": ("fake.pdf", b"not-a-pdf-content", "application/pdf")},
        )
        assert resp.status_code == 400
