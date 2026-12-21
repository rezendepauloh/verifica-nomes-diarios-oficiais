# -*- coding: utf-8 -*-
"""
Router FastAPI da aba Dashboard & Controle de Varredura.
Expõe métricas, listagem de ocorrências, atualização de status em lote e controle de varredura.
"""
from __future__ import annotations

import json
import subprocess
import sys
import urllib.parse
from datetime import datetime
from typing import Dict, List, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from src.api.auth import require_auth
from src.config import check_scan_running, read_last_log_lines
from src.database import (
    get_all_monitored_names,
    get_all_monitored_sources,
    get_occurrences,
    update_status_bulk,
)
from src.logger import logger
from src.scrapers import is_scraper_implemented

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"], dependencies=[Depends(require_auth)])


class BulkStatusPayload(BaseModel):
    ids: List[int] = Field(..., min_length=1)
    status: Literal["Lido", "Pendente"]


class StartScanPayload(BaseModel):
    selected_sources: Dict[str, bool] = Field(default_factory=dict)
    active_names: List[str] = Field(default_factory=list)


def _format_highlight_link(link: str, nome: str) -> str:
    if not link:
        return ""
    nome_encoded = urllib.parse.quote(nome or "")
    if link.lower().endswith(".pdf") or "#page=" in link.lower():
        if "#page=" in link:
            return f"{link}&search={nome_encoded}"
        return f"{link}#search={nome_encoded}"
    return f"{link}#:~:text={nome_encoded}"


def _parse_br_date_key(date_str: str) -> datetime:
    try:
        return datetime.strptime((date_str or "").strip(), "%d/%m/%Y")
    except Exception:
        return datetime.min


@router.get("/summary")
def get_dashboard_summary():
    """Retorna métricas, ocorrências formatadas, opções de filtro e configuração da sidebar."""
    raw_occurrences = get_occurrences()

    items = []
    nomes_set = set()
    fontes_set = set()
    meses_set = set()
    pendentes = 0

    for row in raw_occurrences:
        occ_id, nome, fonte, data_busca, link, contexto, status, registrado_em = row
        dt = _parse_br_date_key(data_busca)
        mes_ano = dt.strftime("%m/%Y") if dt != datetime.min else "Sem Data"
        if status == "Pendente":
            pendentes += 1
        nomes_set.add(nome)
        fontes_set.add(fonte)
        meses_set.add(mes_ano)

        items.append(
            {
                "id": occ_id,
                "nome": nome,
                "fonte": fonte,
                "data_busca": data_busca or "",
                "mes_ano": mes_ano,
                "link": link or "",
                "link_highlight": _format_highlight_link(link or "", nome),
                "contexto": contexto or "",
                "status": status or "Pendente",
                "registrado_em": str(registrado_em or ""),
                "_sort_dt": dt,
            }
        )

    items.sort(key=lambda x: (x["_sort_dt"], x["id"]), reverse=True)
    for item in items:
        item.pop("_sort_dt", None)

    meses_sorted = sorted(
        [m for m in meses_set if m != "Sem Data"],
        key=lambda m: datetime.strptime(m, "%m/%Y"),
        reverse=True,
    )
    if "Sem Data" in meses_set:
        meses_sorted.append("Sem Data")

    monitored_names = [
        {"id": row[0], "name": row[1], "active": bool(row[4])}
        for row in get_all_monitored_names()
    ]
    monitored_sources = [
        {
            "id": row[0],
            "slug": row[1],
            "label": row[2],
            "active": bool(row[5]),
            "implemented": bool(is_scraper_implemented(row[1])),
        }
        for row in get_all_monitored_sources()
    ]

    total = len(items)
    return {
        "metrics": {
            "total": total,
            "pendentes": pendentes,
            "lidos": total - pendentes,
        },
        "occurrences": items,
        "filters": {
            "nomes": sorted(nomes_set),
            "fontes": sorted(fontes_set),
            "meses": meses_sorted,
        },
        "sidebar": {
            "monitored_names": monitored_names,
            "monitored_sources": monitored_sources,
        },
        "scan": {
            "running": bool(check_scan_running()),
        },
    }


@router.patch("/occurrences/status")
def patch_occurrences_status(payload: BulkStatusPayload):
    """Atualiza em lote o status (Lido/Pendente) de ocorrências selecionadas."""
    update_status_bulk(payload.ids, payload.status)
    return {"updated": len(payload.ids), "status": payload.status}


@router.post("/scan")
def start_manual_scan(payload: StartScanPayload):
    """Dispara uma nova varredura manual em segundo plano via src/run_scan.py."""
    if check_scan_running():
        raise HTTPException(status_code=409, detail="Já existe uma varredura em execução.")

    logger.info("Botão 'Iniciar Nova Varredura Completa' acionado via FastAPI. Iniciando subprocesso...")
    subprocess.Popen(
        [
            sys.executable,
            "src/run_scan.py",
            json.dumps(payload.selected_sources),
            json.dumps(payload.active_names),
            "manual_painel",
        ]
    )
    return {"started": True}


@router.get("/scan/status")
def get_scan_status():
    """Retorna se há varredura em execução e as últimas 100 linhas de log."""
    return {
        "running": bool(check_scan_running()),
        "logs": read_last_log_lines(100),
    }
