# -*- coding: utf-8 -*-
"""
Router FastAPI da aba Configurações do Sistema:
- Nomes Monitorados (CRUD + teste CallMeBot)
- Fontes & Diários Oficiais (CRUD + status do scraper)
- Agendamento Automático & Histórico de Varreduras
- Histórico de Alertas de Concursos
- Sincronização com .env
"""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from src.api.auth import require_auth
from src.config import format_br_datetime
from src.database import (
    add_monitored_name,
    add_monitored_source,
    delete_monitored_name,
    delete_monitored_source,
    get_all_monitored_names,
    get_all_monitored_sources,
    get_cronograma_alert_history,
    get_scan_history,
    get_schedule_config,
    save_schedule_config,
    seed_config_from_env_if_empty,
    update_monitored_name,
    update_monitored_source,
)
from src.editais import check_and_notify_cronograma_deadlines
from src.notifications import test_callmebot_connection
from src.scheduler import DAY_LABELS, calculate_next_run
from src.scrapers import is_scraper_implemented

router = APIRouter(prefix="/api/config", tags=["configuracoes"], dependencies=[Depends(require_auth)])


class MonitoredNameCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = ""
    callmebot_apikey: str = ""


class MonitoredNameUpdate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = ""
    callmebot_apikey: Optional[str] = None
    active: bool = True


class CallMeBotTestPayload(BaseModel):
    phone: str = Field(..., min_length=8)
    apikey: str = ""
    name: str = "Teste"
    name_id: Optional[int] = None


class MonitoredSourceCreate(BaseModel):
    slug: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=120)
    url: str = Field(..., min_length=5, max_length=500)
    description: str = ""


class MonitoredSourceUpdate(BaseModel):
    slug: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=120)
    url: str = Field(..., min_length=5, max_length=500)
    description: str = ""
    active: bool = True


class ScheduleUpdatePayload(BaseModel):
    enabled: bool
    days_of_week: List[str] = Field(default_factory=list)
    times: List[str] = Field(default_factory=list)


@router.get("/overview")
def get_config_overview():
    """Retorna todas as configurações consolidadas para carregamento rápido da aba."""
    names = [
        {
            "id": r[0],
            "name": r[1],
            "phone": r[2] or "",
            "has_apikey": bool(r[3]),
            "active": bool(r[4]),
            "created_at": str(r[5] or ""),
        }
        for r in get_all_monitored_names()
    ]

    sources = [
        {
            "id": r[0],
            "slug": r[1],
            "name": r[2],
            "url": r[3] or "",
            "description": r[4] or "",
            "active": bool(r[5]),
            "implemented": bool(is_scraper_implemented(r[1])),
            "created_at": str(r[6] or ""),
        }
        for r in get_all_monitored_sources()
    ]

    sched = get_schedule_config() or {}
    next_run_dt = calculate_next_run(
        sched.get("days_of_week", []),
        sched.get("times", []),
    ) if sched.get("enabled") else None

    history = [
        {
            "id": r[0],
            "executed_at": format_br_datetime(r[1]),
            "trigger_type": r[2] or "",
            "new_records": int(r[3] or 0),
            "success": bool(r[4]),
            "details": r[5] or "",
        }
        for r in get_scan_history(limit=200)
    ]

    alerts = [
        {
            "id": a.get("id"),
            "edital_id": a.get("edital_id"),
            "edital_titulo": a.get("edital_titulo", ""),
            "edital_cargo": a.get("edital_cargo", ""),
            "edital_interessado": a.get("edital_interessado", ""),
            "evento": a.get("evento", ""),
            "data_evento": a.get("data_alvo") or a.get("data_inicio") or "",
            "tipo_alerta": a.get("tipo_alerta", ""),
            "phone": a.get("phone", ""),
            "enviado_em": format_br_datetime(a.get("created_at")),
        }
        for a in get_cronograma_alert_history(limit=500)
    ]

    return {
        "names": names,
        "sources": sources,
        "schedule": {
            "enabled": bool(sched.get("enabled", False)),
            "days_of_week": sched.get("days_of_week", []),
            "times": sched.get("times", []),
            "last_run_at": format_br_datetime(sched.get("last_run_at")),
            "next_run_at": format_br_datetime(next_run_dt, is_utc=False) if next_run_dt else "-",
            "day_labels": DAY_LABELS,
        },
        "scan_history": history,
        "alert_history": alerts,
    }


@router.post("/names")
def create_name(payload: MonitoredNameCreate):
    ok = add_monitored_name(payload.name.strip(), payload.phone.strip(), payload.callmebot_apikey.strip())
    if not ok:
        raise HTTPException(status_code=409, detail="Nome já cadastrado ou inválido.")
    return {"created": True}


@router.put("/names/{name_id}")
def edit_name(name_id: int, payload: MonitoredNameUpdate):
    existing = next((r for r in get_all_monitored_names() if r[0] == name_id), None)
    if not existing:
        raise HTTPException(status_code=404, detail="Nome não encontrado.")
    apikey_to_save = existing[3] if (payload.callmebot_apikey is None or payload.callmebot_apikey == "") else payload.callmebot_apikey.strip()
    ok = update_monitored_name(name_id, payload.name.strip(), payload.phone.strip(), apikey_to_save, 1 if payload.active else 0)
    if not ok:
        raise HTTPException(status_code=400, detail="Não foi possível atualizar o nome.")
    return {"updated": True}


@router.delete("/names/{name_id}")
def remove_name(name_id: int):
    ok = delete_monitored_name(name_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Nome não encontrado.")
    return {"deleted": True}


@router.post("/names/test-whatsapp")
def test_whatsapp(payload: CallMeBotTestPayload):
    apikey = payload.apikey.strip()
    if not apikey and payload.name_id is not None:
        existing = next((r for r in get_all_monitored_names() if r[0] == payload.name_id), None)
        if existing and existing[3]:
            apikey = str(existing[3]).strip()
    if not apikey:
        raise HTTPException(status_code=400, detail="Informe a API Key do CallMeBot para testar.")
    ok, msg = test_callmebot_connection(payload.phone.strip(), apikey)
    return {"ok": bool(ok), "message": msg}


@router.post("/sources")
def create_source(payload: MonitoredSourceCreate):
    ok = add_monitored_source(
        payload.slug.strip().lower(),
        payload.name.strip(),
        payload.url.strip(),
        payload.description.strip(),
    )
    if not ok:
        raise HTTPException(status_code=409, detail="Fonte já cadastrada ou inválida.")
    return {"created": True}


@router.put("/sources/{source_id}")
def edit_source(source_id: int, payload: MonitoredSourceUpdate):
    ok = update_monitored_source(
        source_id,
        payload.slug.strip().lower(),
        payload.name.strip(),
        payload.url.strip(),
        payload.description.strip(),
        1 if payload.active else 0,
    )
    if not ok:
        raise HTTPException(status_code=400, detail="Não foi possível atualizar a fonte.")
    return {"updated": True}


@router.delete("/sources/{source_id}")
def remove_source(source_id: int):
    ok = delete_monitored_source(source_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Fonte não encontrada.")
    return {"deleted": True}


@router.put("/schedule")
def update_schedule(payload: ScheduleUpdatePayload):
    clean_times = [t.strip() for t in payload.times if t.strip()]
    save_schedule_config(payload.enabled, payload.days_of_week, clean_times)
    next_run_dt = calculate_next_run(payload.days_of_week, clean_times) if payload.enabled else None
    return {
        "saved": True,
        "next_run_at": format_br_datetime(next_run_dt, is_utc=False) if next_run_dt else "-",
    }


@router.post("/alerts/check")
def run_alerts_check(force_all: bool = False):
    """Dispara a rotina de verificação de prazos de cronograma (ou teste manual com force_all=True)."""
    result = check_and_notify_cronograma_deadlines(force_all=force_all)
    return {"ok": True, "result": result}


@router.post("/seed-env")
def sync_env_seed():
    seed_config_from_env_if_empty(force=True)
    return {"synced": True}
