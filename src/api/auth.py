# -*- coding: utf-8 -*-
"""
Autenticação WebUI/API Fail-Closed para FastAPI.
Integra-se diretamente ao módulo `src/security.py` (comparação em tempo constante,
rate limiting contra brute-force e bloqueio Fail-Closed).
"""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time
from typing import Optional

from fastapi import Depends, HTTPException, Request, Response

from src.security import authenticate_request

SESSION_COOKIE_NAME = "vdo_session"
CSRF_COOKIE_NAME = "vdo_csrf"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 dias


def is_auth_required() -> bool:
    """Retorna True se APP_AUTH_REQUIRED estiver habilitado no ambiente."""
    return os.getenv("APP_AUTH_REQUIRED", "false").strip().lower() in ("1", "true", "yes", "on")


def _get_signing_secret() -> bytes:
    """Deriva chave de assinatura HMAC a partir dos segredos configurados no ambiente."""
    pwd = os.getenv("APP_ADMIN_PASSWORD", "").strip()
    tok = os.getenv("APP_API_TOKEN", "").strip()
    seed = f"{pwd}:{tok}".encode("utf-8")
    return hashlib.sha256(seed).digest()


def create_session_token(now: Optional[int] = None) -> str:
    """Gera token de sessão assinado com timestamp + nonce + HMAC-SHA256."""
    ts = int(now if now is not None else time.time())
    nonce = secrets.token_hex(16)
    payload = f"{ts}.{nonce}"
    sig = hmac.new(_get_signing_secret(), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def verify_session_token(token: Optional[str], now: Optional[int] = None) -> bool:
    """Valida assinatura HMAC e expiração do token de sessão."""
    if not token or token.count(".") != 2:
        return False
    ts_str, nonce, sig = token.split(".", 2)
    if not ts_str.isdigit() or not nonce or not sig:
        return False
    ts = int(ts_str)
    current = int(now if now is not None else time.time())
    if current - ts > SESSION_TTL_SECONDS or ts - current > 300:
        return False
    expected = hmac.new(_get_signing_secret(), f"{ts_str}.{nonce}".encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig.encode("utf-8"), expected.encode("utf-8"))


def is_request_authenticated(request: Request) -> bool:
    """Verifica se a requisição está autenticada (cookie de sessão ou Bearer token)."""
    if not is_auth_required():
        return True

    cookie_token = request.cookies.get(SESSION_COOKIE_NAME)
    if verify_session_token(cookie_token):
        return True

    auth_header = request.headers.get("authorization")
    if auth_header:
        client_ip = request.client.host if request.client else "unknown"
        res = authenticate_request(auth_header=auth_header, client_id=client_ip)
        return bool(res["authenticated"])

    return False


def require_auth(request: Request) -> None:
    """Dependência FastAPI para proteger rotas privadas (Fail-Closed + CSRF em mutações)."""
    if not is_auth_required():
        return

    expected_password = os.getenv("APP_ADMIN_PASSWORD", "").strip()
    expected_token = os.getenv("APP_API_TOKEN", "").strip()
    if not expected_password and not expected_token:
        raise HTTPException(
            status_code=503,
            detail="Fail-Closed: APP_AUTH_REQUIRED=true, mas APP_ADMIN_PASSWORD/APP_API_TOKEN não configurados.",
        )

    if not is_request_authenticated(request):
        raise HTTPException(status_code=401, detail="Unauthorized: autenticação necessária.")

    # Proteção CSRF (Double-Submit Cookie) para requisições mutáveis autenticadas via cookie
    if request.method in ("POST", "PUT", "PATCH", "DELETE") and not request.headers.get("authorization"):
        csrf_cookie = request.cookies.get(CSRF_COOKIE_NAME, "")
        csrf_header = request.headers.get("x-csrf-token", "")
        if not csrf_cookie or not csrf_header or not hmac.compare_digest(csrf_cookie, csrf_header):
            raise HTTPException(status_code=403, detail="Forbidden: token CSRF ausente ou inválido.")


def set_session_cookies(response: Response, secure: bool = False) -> str:
    """Define cookie de sessão HttpOnly e cookie CSRF legível pelo frontend."""
    session_token = create_session_token()
    csrf_token = secrets.token_urlsafe(24)

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_token,
        httponly=True,
        samesite="lax",
        secure=secure,
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=secure,
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )
    return csrf_token


def clear_session_cookies(response: Response) -> None:
    """Remove os cookies de sessão e CSRF."""
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    response.delete_cookie(key=CSRF_COOKIE_NAME, path="/")
