"""Workspace administrator diagnostics and edge maintenance."""

import asyncio
import secrets
from datetime import UTC, datetime, timedelta

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import delete, text
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.db import get_db
from app.doctor import webhook_status
from app.models import DEFAULT_WORKSPACE_ID, DeliveryReceipt, User
from app.services import llm, runtime_settings

router = APIRouter(tags=["integrations"])


def row(name, status, detail):
    return {"name": name, "status": status, "detail": detail}


@router.post("/internal/maintenance")
def maintain(request: Request, db: Session = Depends(get_db)):
    secret = get_settings().origin_secret
    if not secret or not secrets.compare_digest(
        secret.encode(), request.headers.get("x-intake-origin", "").encode()
    ):
        raise HTTPException(403)
    db.execute(
        delete(DeliveryReceipt).where(DeliveryReceipt.created_at < datetime.now(UTC) - timedelta(days=7))
    )
    db.commit()
    return {"ok": True}


@router.get("/api/operations")
@router.post("/api/operations/probe")
async def operations(request: Request, db: Session = Depends(get_db), user: User = Depends(require_admin)):
    rate_limit(request)
    live = request.method == "POST"
    cfg = llm.resolve_config(runtime_settings.llm_overrides(db, user.workspace_id))
    s = get_settings()
    db.execute(text("SELECT 1"))
    rows = [
        row("Database", "OK", db.get_bind().dialect.name + " • query succeeded"),
        row("Staff sign-in", "CONFIG", "Supabase Auth" if s.supabase_auth else "Application accounts"),
        row("Attachments", "CONFIG", "Supabase private bucket" if s.supabase_bucket else "Local disk"),
    ]
    bot = user.workspace_id == DEFAULT_WORKSPACE_ID and s.telegram_bot_token
    if not live or not bot:
        rows.append(
            row(
                "Telegram",
                "CONFIG" if bot else "SKIP",
                "Probe available" if bot else "Not configured for this workspace",
            )
        )
    else:
        try:
            async with httpx.AsyncClient(timeout=8) as client:
                base = "https://api.telegram.org/bot" + s.telegram_bot_token
                me = (await client.get(base + "/getMe")).json()
                if not me.get("ok"):
                    rows.append(row("Telegram", "FAIL", "Bot token rejected"))
                elif not s.telegram_webhook_secret:
                    rows.append(row("Telegram", "FAIL", "Missing webhook secret"))
                else:
                    info = (await client.get(base + "/getWebhookInfo")).json()
                    status, _, detail = webhook_status(info, production=True)
                    if (
                        s.origin_secret
                        and (info.get("result") or {}).get("url")
                        != s.public_app_url.rstrip("/") + "/api/webhook/telegram"
                    ):
                        status, detail = "FAIL", "Webhook does not match the public gateway"
                    rows.append(row("Telegram", status, detail))
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            rows.append(row("Telegram", "FAIL", "Bot API unavailable"))
    if cfg.provider == "mock":
        rows.append(row("AI", "SKIP", "Offline deterministic replies. Check provider and key."))
    elif not live:
        rows.append(row("AI", "CONFIG", cfg.provider + " / " + cfg.model))
    else:
        try:
            answer = await asyncio.wait_for(
                llm.complete([{"role": "user", "content": "Reply only OK"}], cfg), 25
            )
            rows.append(
                row(
                    "AI",
                    "OK" if answer.strip() else "FAIL",
                    cfg.provider + (" responded" if answer.strip() else " empty reply"),
                )
            )
        except llm.LLMError as exc:
            rows.append(row("AI", "FAIL", str(exc)[:120]))
        except TimeoutError:
            rows.append(row("AI", "FAIL", "Provider timed out"))
    return rows
