import logging
import secrets as secrets_lib

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.db import get_db
from app.models import DeliveryReceipt, PendingReply
from app.services import telegram as telegram_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/webhook", tags=["telegram"])


@router.post("/telegram", dependencies=[Depends(rate_limit)])
async def telegram_webhook(request: Request, db: Session = Depends(get_db)):
    """Telegram webhook endpoint, authenticated by the secret token Telegram
    echoes back in `X-Telegram-Bot-Api-Secret-Token` (registered via setWebhook).

    Fails **closed**: an unset `TELEGRAM_WEBHOOK_SECRET` rejects every request
    rather than disabling the check. Updates handled here mutate lead state —
    accept/reject, status changes, internal notes — so an unauthenticated caller
    who can reach this route can drive the CRM. Skipping validation when the
    secret is missing would make a misconfigured deploy silently world-writable,
    which is the opposite of what a missing credential should do.
    """
    settings = get_settings()
    expected = settings.telegram_webhook_secret

    if not expected:
        logger.warning(
            "Telegram webhook rejected: TELEGRAM_WEBHOOK_SECRET is not configured. "
            "Set it and register it with setWebhook(secret_token=...) to enable the endpoint."
        )
        raise HTTPException(status_code=403, detail="Webhook is not configured")

    provided = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
    # Constant-time: a plain != leaks the shared secret one byte at a time to an
    # attacker who can measure response latency across many requests.
    if not secrets_lib.compare_digest(provided, expected):
        logger.warning("Telegram webhook rejected: invalid secret token")
        raise HTTPException(status_code=403, detail="Invalid webhook secret")

    update = await request.json()
    if not settings.origin_secret:
        return await telegram_service.handle_update(db, update)
    if not isinstance(update, dict) or type(update.get("update_id")) is not int:
        raise HTTPException(400, "Missing update id")
    bot = settings.telegram_bot_token.partition(":")[0]
    if not bot.isdecimal():
        raise HTTPException(503, "Bot token missing")
    key = f"{bot}:{update['update_id']}"
    db.add(DeliveryReceipt(key=key))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.get(DeliveryReceipt, key):
            await flush_replies(db, key)
            return {"ok": True, "duplicate": True}
        raise
    replies = []
    token = telegram_service.reply_buffer.set(replies)
    try:
        result = await telegram_service.handle_update(db, update)
        for payload in replies:
            db.add(PendingReply(receipt=key, payload=payload))
        db.commit()
    except Exception:
        db.rollback()
        receipt = db.get(DeliveryReceipt, key)
        if receipt:
            db.delete(receipt)
            db.commit()
        raise
    finally:
        telegram_service.reply_buffer.reset(token)
    await flush_replies(db, key)
    return result


async def flush_replies(db: Session, key: str):
    # Retry outbound messages without applying the inbound CRM operation twice.
    while True:
        pending = db.scalar(
            select(PendingReply)
            .where(PendingReply.receipt == key)
            .order_by(PendingReply.id)
            .limit(1)
            .with_for_update()
        )
        if not pending:
            return
        try:
            await telegram_service._api("sendMessage", pending.payload, raise_on_error=True)
        except telegram_service.TelegramError:
            db.rollback()
            raise HTTPException(503, "Telegram delivery deferred") from None
        db.delete(pending)
        db.commit()
