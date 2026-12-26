# -*- coding: utf-8 -*-
"""
Aplicação principal FastAPI — Verifica Nomes em Diários Oficiais & Central de Editais.
Serve a API REST em `/api/*` e a interface web SPA/PWA em `/`.
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.gzip import DEFAULT_EXCLUDED_CONTENT_TYPES

from src.api.auth import (
    clear_session_cookies,
    is_auth_required,
    is_request_authenticated,
    set_session_cookies,
)
from src.api.routers.configuracoes import router as config_router
from src.api.routers.dashboard import router as dashboard_router
from src.api.routers.editais import router as editais_router
from src.config import ROOT_DIR
from src.database import init_db
from src.scheduler import start_scheduler_if_not_running
from src.security import authenticate_request, get_security_headers

WEB_DIR = ROOT_DIR / "web"
STATIC_PDFJS_DIR = ROOT_DIR / "static" / "pdfjs"
VERSION_FILE = ROOT_DIR / "VERSION"


def _read_app_version() -> str:
    if VERSION_FILE.exists():
        return VERSION_FILE.read_text(encoding="utf-8").strip() or "dev"
    return "dev"


class LoginPayload(BaseModel):
    password: str


def create_app(start_scheduler: bool = True) -> FastAPI:
    """Factory da aplicação FastAPI (facilita testes isolados sem agendador em background)."""

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        init_db()
        if start_scheduler:
            start_scheduler_if_not_running()
        yield

    application = FastAPI(
        title="Verifica Nomes em Diários Oficiais & Central de Editais",
        version=_read_app_version(),
        docs_url="/api/docs",
        redoc_url=None,
        lifespan=lifespan,
    )

    # Registra GZip antes do BaseHTTPMiddleware de headers para preservar Content-Length
    # e garantir que respostas pequenas (< 1 KB, ex.: /api/health) não sejam comprimidas.
    application.add_middleware(
        GZipMiddleware,
        minimum_size=1000,
        compresslevel=6,
        exclude_content_types=DEFAULT_EXCLUDED_CONTENT_TYPES + ("application/pdf",),
    )

    @application.middleware("http")
    async def security_headers_middleware(request: Request, call_next):
        response = await call_next(request)
        for header_name, header_val in get_security_headers().items():
            response.headers.setdefault(header_name, header_val)
        return response

    # ------------------------------------------------------------------
    # Endpoints de Saúde & Autenticação
    # ------------------------------------------------------------------
    @application.get("/api/health")
    def api_health():
        return {
            "status": "ok",
            "version": _read_app_version(),
            "auth_required": is_auth_required(),
        }

    @application.get("/api/auth/status")
    def api_auth_status(request: Request):
        return {
            "auth_required": is_auth_required(),
            "authenticated": is_request_authenticated(request),
            "version": _read_app_version(),
        }

    @application.post("/api/auth/login")
    def api_auth_login(payload: LoginPayload, request: Request, response: Response):
        if not is_auth_required():
            return {"authenticated": True, "auth_required": False}

        client_ip = request.client.host if request.client else "unknown"
        res = authenticate_request(password_input=payload.password, client_id=client_ip)
        if not res["authenticated"]:
            raise HTTPException(status_code=res["status_code"], detail=res["error"])

        is_https = request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"
        csrf_token = set_session_cookies(response, secure=is_https)
        return {"authenticated": True, "csrf_token": csrf_token}

    @application.post("/api/auth/logout")
    def api_auth_logout(response: Response):
        clear_session_cookies(response)
        return {"authenticated": False}

    # ------------------------------------------------------------------
    # Routers de Domínio
    # ------------------------------------------------------------------
    application.include_router(dashboard_router)
    application.include_router(config_router)
    application.include_router(editais_router)

    # ------------------------------------------------------------------
    # Assets estáticos (PDF.js e Frontend Vanilla)
    # ------------------------------------------------------------------
    if STATIC_PDFJS_DIR.exists():
        application.mount(
            "/static/pdfjs",
            StaticFiles(directory=str(STATIC_PDFJS_DIR)),
            name="pdfjs",
        )

    if (WEB_DIR / "css").exists():
        application.mount("/css", StaticFiles(directory=str(WEB_DIR / "css")), name="web_css")
    if (WEB_DIR / "js").exists():
        application.mount("/js", StaticFiles(directory=str(WEB_DIR / "js")), name="web_js")

    @application.get("/manifest.webmanifest", include_in_schema=False)
    def serve_manifest():
        manifest_file = WEB_DIR / "manifest.webmanifest"
        if not manifest_file.exists():
            return JSONResponse({"detail": "Manifest não encontrado."}, status_code=404)
        return FileResponse(str(manifest_file), media_type="application/manifest+json")

    @application.get("/sw.js", include_in_schema=False)
    def serve_sw():
        sw_file = WEB_DIR / "sw.js"
        if not sw_file.exists():
            return JSONResponse({"detail": "Service Worker não encontrado."}, status_code=404)
        return FileResponse(
            str(sw_file),
            media_type="application/javascript; charset=utf-8",
            headers={"Cache-Control": "no-cache", "Service-Worker-Allowed": "/"},
        )

    @application.get("/icon.svg", include_in_schema=False)
    @application.get("/favicon.ico", include_in_schema=False)
    def serve_icon():
        icon_file = WEB_DIR / "icon.svg"
        if not icon_file.exists():
            return JSONResponse({"detail": "Ícone não encontrado."}, status_code=404)
        return FileResponse(str(icon_file), media_type="image/svg+xml")

    @application.get("/", include_in_schema=False)
    def serve_index():
        index_file = WEB_DIR / "index.html"
        if not index_file.exists():
            return JSONResponse({"detail": "Frontend não encontrado."}, status_code=404)
        return FileResponse(str(index_file), media_type="text/html; charset=utf-8")

    return application


app = create_app()
