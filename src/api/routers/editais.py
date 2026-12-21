# -*- coding: utf-8 -*-
"""
Router FastAPI da Central de Editais & Concursos:
- Listagem, cadastro com upload seguro de PDF e exclusão de editais
- Cronograma interativo com status dinâmico e exportação .ics
- Edital Verticalizado com atualização instantânea por tópico (não-destrutiva)
- Leitor PDF seguro (compatível com Mozilla PDF.js)
- Robô de retificações (verificação e aplicação com merge semântico)
"""
from __future__ import annotations

from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel

from src.api.auth import require_auth
from src.config import EDITAIS_DIR, ROOT_DIR, UPLOADS_DIR, get_edital_folder
from src.database import (
    delete_edital,
    get_all_editais,
    get_cronograma_by_edital,
    get_documentos_by_edital,
    get_edital_by_id,
    get_verticalizado_by_edital,
    save_cronograma_items,
    save_edital,
    save_edital_documento,
    save_verticalizado_items,
    update_edital,
    update_verticalizado_item,
)
from src.editais import (
    extract_cronograma_local,
    extract_full_text_by_pages,
    extract_verticalizado_local,
)
from src.editais.calendar_utils import (
    compute_event_status,
    generate_gcal_url,
    generate_ics_calendar,
    split_period_into_events,
)
from src.editais.updater import check_for_updates, download_document, process_retificacao_pdf
from src.security import MAX_DOWNLOAD_SIZE_BYTES, is_valid_pdf_bytes, resolve_safe_path, sanitize_filename

router = APIRouter(prefix="/api/editais", tags=["editais"], dependencies=[Depends(require_auth)])


class VerticalizadoPatchPayload(BaseModel):
    field: Literal["teoria_concluida", "resumo_concluido", "questoes_feitas", "revisao_1", "revisao_2"]
    value: Literal[0, 1]


class ApplyRetificacaoPayload(BaseModel):
    url: str
    titulo: str
    tipo: str = "Retificação"


class EditalUpdatePayload(BaseModel):
    titulo: str
    cargo: str = ""
    banca: str = ""
    ano: int = 2026
    interessado: str = "Ambos"
    status: str = "Em Andamento"
    link_oficial: str = ""
    link_inscricao: str = ""
    observacoes: str = ""


def _resolve_pdf_path_safe(raw_path: str) -> Optional[Path]:
    """Resolve caminhos salvos no container (/app/uploads/...) ou no host (uploads/...) dentro de UPLOADS_DIR."""
    if not raw_path:
        return None
    cleaned = str(raw_path).strip()
    if cleaned.startswith("/app/"):
        cleaned = cleaned[len("/app/"):]
    cand = Path(cleaned)
    if not cand.is_absolute():
        cand = ROOT_DIR / cand
    try:
        resolved = resolve_safe_path(cand, allowed_roots=[UPLOADS_DIR, EDITAIS_DIR])
        return resolved if resolved.exists() and resolved.is_file() else None
    except ValueError:
        return None


@router.get("")
def list_editais(
    interessado: str = Query(default="Todos"),
    status: str = Query(default="Todos"),
):
    """Lista editais cadastrados com filtros opcionais."""
    return {"editais": get_all_editais(interessado=interessado, status=status)}


@router.post("")
async def create_edital(
    titulo: str = Form(...),
    cargo: str = Form(""),
    banca: str = Form(""),
    ano: int = Form(2026),
    interessado: str = Form("Ambos"),
    link_oficial: str = Form(""),
    file: UploadFile = File(...),
):
    """Cadastra novo edital via upload de PDF, valida assinatura mágica e extrai cronograma/verticalizado."""
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Arquivo PDF vazio.")
    if len(content) > MAX_DOWNLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Arquivo excede o limite máximo permitido (50 MB).")
    if not is_valid_pdf_bytes(content):
        raise HTTPException(status_code=400, detail="Arquivo inválido: assinatura mágica %PDF- não detectada.")

    folder = get_edital_folder(titulo=titulo, ano=ano, link_oficial=link_oficial)
    safe_name = sanitize_filename(file.filename or "edital.pdf", default_ext=".pdf")
    dest_path = resolve_safe_path(folder, safe_name, allowed_roots=[EDITAIS_DIR])
    dest_path.write_bytes(content)

    rel_path = str(dest_path.relative_to(ROOT_DIR))
    edital_id = save_edital(
        titulo=titulo.strip(),
        cargo=cargo.strip(),
        banca=banca.strip(),
        ano=int(ano),
        interessado=interessado.strip() or "Ambos",
        arquivo_nome=safe_name,
        arquivo_path=rel_path,
        link_oficial=link_oficial.strip(),
    )
    if not edital_id:
        raise HTTPException(status_code=500, detail="Erro ao salvar edital no banco de dados.")

    # Extração local automática (não bloqueia cadastro se falhar)
    extracted_crono = 0
    extracted_vert = 0
    try:
        pages_text = extract_full_text_by_pages(str(dest_path))
        full_text = "\n".join(pages_text) if isinstance(pages_text, list) else str(pages_text or "")
        crono_items = extract_cronograma_local(full_text)
        if crono_items:
            save_cronograma_items(edital_id, crono_items)
            extracted_crono = len(crono_items)
        vert_items = extract_verticalizado_local(full_text, cargo=cargo.strip())
        if vert_items:
            save_verticalizado_items(edital_id, vert_items)
            extracted_vert = len(vert_items)
    except Exception:
        pass

    return {
        "id": edital_id,
        "arquivo_nome": safe_name,
        "cronograma_extraido": extracted_crono,
        "verticalizado_extraido": extracted_vert,
    }


@router.get("/{edital_id}")
def get_edital_detail(edital_id: int):
    """Retorna detalhes completos de um edital (dados, cronograma, verticalizado, documentos e métricas)."""
    edital = get_edital_by_id(edital_id)
    if not edital:
        raise HTTPException(status_code=404, detail="Edital não encontrado.")

    cronograma_raw = get_cronograma_by_edital(edital_id)
    cronograma = []
    edital_titulo = edital.get("titulo", "")
    edital_link = edital.get("link_oficial", "")
    for item in cronograma_raw:
        row = dict(item)
        data_ref = row.get("data_inicio") or row.get("data_evento") or ""
        sit_label, sit_emoji = compute_event_status(data_ref)
        row["situacao"] = sit_label
        row["situacao_emoji"] = sit_emoji

        gcal_links = []
        try:
            sub_events = split_period_into_events(row.get("evento", ""), data_ref, sigla_edital=edital_titulo)
            for idx, ev in enumerate(sub_events):
                ev_date = ev.get("data_inicio")
                if not ev_date:
                    continue
                if len(sub_events) == 1:
                    btn_label = "📅 Adicionar"
                else:
                    btn_label = "📅 Fim" if ev.get("is_fim") else "📅 Início"
                desc = f"Edital: {edital_titulo}\nEvento: {row.get('evento', '')}"
                if edital_link:
                    desc += f"\nLink Oficial: {edital_link}"
                gcal_links.append(
                    {
                        "label": btn_label,
                        "url": generate_gcal_url(titulo=ev.get("titulo", row.get("evento", "")), data_ev=ev_date, descricao=desc),
                    }
                )
        except Exception:
            pass
        row["gcal_links"] = gcal_links
        cronograma.append(row)

    verticalizado = get_verticalizado_by_edital(edital_id)
    documentos = get_documentos_by_edital(edital_id)

    total_topicos = len(verticalizado)
    teoria = sum(1 for t in verticalizado if t.get("teoria_concluida"))
    resumo = sum(1 for t in verticalizado if t.get("resumo_concluido"))
    questoes = sum(1 for t in verticalizado if t.get("questoes_feitas"))
    rev1 = sum(1 for t in verticalizado if t.get("revisao_1"))
    rev2 = sum(1 for t in verticalizado if t.get("revisao_2"))
    pct = round((teoria / total_topicos) * 100, 1) if total_topicos else 0.0

    return {
        "edital": edital,
        "cronograma": cronograma,
        "verticalizado": verticalizado,
        "documentos": documentos,
        "metricas_estudo": {
            "total": total_topicos,
            "teoria": teoria,
            "resumo": resumo,
            "questoes": questoes,
            "revisao_1": rev1,
            "revisao_2": rev2,
            "percentual_teoria": pct,
        },
        "has_pdf": _resolve_pdf_path_safe(edital.get("arquivo_path", "")) is not None,
    }


@router.put("/{edital_id}")
def edit_edital(edital_id: int, payload: EditalUpdatePayload):
    """Atualiza os dados cadastrais de um edital existente."""
    if not get_edital_by_id(edital_id):
        raise HTTPException(status_code=404, detail="Edital não encontrado.")
    ok = update_edital(
        edital_id=edital_id,
        titulo=payload.titulo.strip(),
        cargo=payload.cargo.strip(),
        banca=payload.banca.strip(),
        ano=int(payload.ano),
        interessado=payload.interessado.strip() or "Ambos",
        status=payload.status.strip() or "Em Andamento",
        link_oficial=payload.link_oficial.strip(),
        observacoes=payload.observacoes.strip(),
        link_inscricao=payload.link_inscricao.strip(),
    )
    if not ok:
        raise HTTPException(status_code=500, detail="Não foi possível atualizar o edital.")
    return {"updated": True, "edital": get_edital_by_id(edital_id)}


@router.delete("/{edital_id}")
def remove_edital(edital_id: int):
    if not get_edital_by_id(edital_id):
        raise HTTPException(status_code=404, detail="Edital não encontrado.")
    ok = delete_edital(edital_id)
    return {"deleted": bool(ok)}


@router.patch("/{edital_id}/verticalizado/{item_id}")
def patch_verticalizado_topic(edital_id: int, item_id: int, payload: VerticalizadoPatchPayload):
    """Atualiza um único marcador de estudo no Edital Verticalizado (otimizado para resposta instantânea)."""
    if not get_edital_by_id(edital_id):
        raise HTTPException(status_code=404, detail="Edital não encontrado.")
    ok = update_verticalizado_item(item_id, payload.field, payload.value)
    if not ok:
        raise HTTPException(status_code=404, detail="Tópico não encontrado ou não pôde ser atualizado.")
    return {"updated": True, "item_id": item_id, "field": payload.field, "value": payload.value}


@router.get("/{edital_id}/cronograma.ics")
def download_cronograma_ics(edital_id: int):
    """Exporta o cronograma do edital em formato RFC-5545 (.ics) para Google Agenda."""
    edital = get_edital_by_id(edital_id)
    if not edital:
        raise HTTPException(status_code=404, detail="Edital não encontrado.")
    cronograma = get_cronograma_by_edital(edital_id)
    ics_content = generate_ics_calendar(
        edital_titulo=edital.get("titulo", f"Edital {edital_id}"),
        cronograma_items=cronograma,
        link_oficial=edital.get("link_oficial", ""),
    )
    safe_file = sanitize_filename(f"cronograma_{edital.get('titulo', edital_id)}.ics", default_ext=".ics")
    return Response(
        content=ics_content,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_file}"'},
    )


@router.get("/{edital_id}/pdf")
def serve_edital_pdf(edital_id: int, doc_id: Optional[int] = Query(default=None)):
    """Serve o PDF do edital principal ou de uma retificação específica com proteção anti-Path Traversal."""
    edital = get_edital_by_id(edital_id)
    if not edital:
        raise HTTPException(status_code=404, detail="Edital não encontrado.")

    target_path_str = edital.get("arquivo_path", "")
    if doc_id is not None:
        docs = get_documentos_by_edital(edital_id)
        doc = next((d for d in docs if d.get("id") == doc_id), None)
        if not doc:
            raise HTTPException(status_code=404, detail="Documento não encontrado.")
        target_path_str = doc.get("arquivo_path", "")

    resolved = _resolve_pdf_path_safe(target_path_str)
    if not resolved:
        raise HTTPException(status_code=404, detail="Arquivo PDF não encontrado no servidor.")
    return FileResponse(str(resolved), media_type="application/pdf")


@router.post("/{edital_id}/retificacoes/check")
def check_retificacoes(edital_id: int):
    """Verifica novas retificações na página oficial do concurso (Cebraspe/FAPEC/UFMS/genéricas)."""
    edital = get_edital_by_id(edital_id)
    if not edital:
        raise HTTPException(status_code=404, detail="Edital não encontrado.")
    if not edital.get("link_oficial"):
        raise HTTPException(status_code=400, detail="Este edital não possui link oficial configurado.")

    new_docs, all_docs = check_for_updates(edital_id)
    return {"new_docs": new_docs, "all_docs": all_docs}


@router.post("/{edital_id}/retificacoes/apply")
def apply_retificacao(edital_id: int, payload: ApplyRetificacaoPayload):
    """Baixa uma retificação e aplica merge não-destrutivo no cronograma e edital verticalizado."""
    edital = get_edital_by_id(edital_id)
    if not edital:
        raise HTTPException(status_code=404, detail="Edital não encontrado.")

    saved_path = download_document(payload.url, payload.titulo, edital_id=edital_id)
    if not saved_path:
        raise HTTPException(status_code=502, detail="Não foi possível baixar o documento da banca.")

    save_edital_documento(
        edital_id=edital_id,
        titulo=payload.titulo,
        tipo=payload.tipo,
        arquivo_nome=Path(saved_path).name,
        arquivo_path=saved_path,
        url_origem=payload.url,
    )
    result = process_retificacao_pdf(edital_id, saved_path, payload.titulo)
    return {"applied": True, "result": result}
