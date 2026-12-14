"""
Shared FastAPI Dependencies for Server-Side Auth, CSRF, and Row-Level Isolation.

Enforces Controls #6 (Server-side auth), #7 (Lock record access / IDOR guard),
and #9 (Secure HttpOnly session cookie + CSRF header verification).
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Annotated, Any

from fastapi import Depends, HTTPException, Request, Response

from backend.core.security import hash_session_token, verify_csrf_token
from backend.repositories.database import Database
from backend.services.interpreter import SplitLangInterpreter
from backend.services.workspace_state import decode_symbols, encode_symbols

SESSION_COOKIE_NAME = "splitlang_session"


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def set_session_cookie(request: Request, response: Response, raw_token: str) -> None:
    cfg = request.app.state.settings
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=cfg.cookie_secure,
        samesite=cfg.cookie_samesite,
        max_age=cfg.session_ttl_hours * 3600,
        path="/",
    )


def get_database(request: Request) -> Iterator[Database]:
    shared = request.app.state.db
    if shared is not None:
        yield shared
        return
    db = Database(settings=request.app.state.settings, commit_on_write=False)
    try:
        yield db
        db.conn.commit()
    finally:
        db.close()


RequestDatabase = Annotated[Database, Depends(get_database, scope="function")]


def get_current_session(request: Request, db: RequestDatabase) -> dict[str, Any]:
    raw_cookie = request.cookies.get(SESSION_COOKIE_NAME)
    if not raw_cookie:
        raise HTTPException(status_code=401, detail="Authentication required.")
    session = db.get_session_by_token_hash(hash_session_token(raw_cookie))
    if not session:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")
    return session


def require_csrf(
    request: Request,
    session: dict[str, Any] = Depends(get_current_session),
) -> dict[str, Any]:
    provided = request.headers.get("x-csrf-token")
    if not verify_csrf_token(session["csrf_token"], provided):
        raise HTTPException(status_code=403, detail="Invalid or missing CSRF token.")
    return session


def get_user_interpreter(
    request: Request,
    db: Database,
    user_id: int,
    requested_group_id: int | None = None,
) -> SplitLangInterpreter:
    app_state = request.app.state
    if app_state.db is None:
        if not db.lock_workspace(user_id):
            raise HTTPException(status_code=503, detail="Workspace is busy. Try again shortly.")
        active_group_id, symbols = db.load_workspace(user_id)
        env, rules = decode_symbols(symbols)
    else:
        active_group_id = app_state.active_groups.get(user_id)
        env = app_state.user_envs.setdefault(user_id, {})
        rules = app_state.user_rules.setdefault(user_id, {})

    gid = requested_group_id or active_group_id
    if gid is not None:
        # Control #7: Verify ownership before attaching to group
        try:
            db.get_group_by_id(gid, owner_user_id=user_id)
        except PermissionError:
            if requested_group_id is not None:
                raise HTTPException(status_code=403, detail="Access denied to requested group.")
            gid = None
    interp = SplitLangInterpreter(
        db=db, owner_user_id=user_id, active_group_id=gid, env=env, rules=rules
    )
    if app_state.db is not None:
        app_state.active_groups[user_id] = interp.ctx.active_group_id
    return interp


def save_user_interpreter(request: Request, interp: SplitLangInterpreter) -> None:
    ctx = interp.ctx
    if request.app.state.db is None:
        interp.db.save_workspace(ctx.owner_user_id, ctx.active_group_id, encode_symbols(ctx))
    else:
        request.app.state.active_groups[ctx.owner_user_id] = ctx.active_group_id
