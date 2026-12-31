"""Server-only Supabase adapters. Never use the storage secret for user login."""

from urllib.parse import quote

import httpx
from fastapi import HTTPException

from app.core.config import get_settings


def authenticate(email: str, password: str) -> bool:
    s = get_settings()
    try:
        r = httpx.post(
            s.supabase_url.rstrip("/") + "/auth/v1/token",
            params={"grant_type": "password"},
            headers={"apikey": s.supabase_publishable_key},
            json={"email": email, "password": password},
            timeout=10,
        )
        if r.status_code in (400, 401, 403, 422):
            return False
        r.raise_for_status()
        data = r.json()
        user = data["user"]
        return bool(
            data.get("access_token")
            and user.get("email_confirmed_at")
            and user.get("email", "").lower() == email.lower()
            and not user.get("is_anonymous")
        )
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(503, "Identity provider unavailable") from None


def object_request(method: str, name: str, content: bytes | None = None) -> bytes:
    s = get_settings()
    if not s.supabase_storage_key or not s.supabase_bucket or "/" in name or name in (".", ".."):
        raise HTTPException(503, "Storage not configured")
    key = s.supabase_storage_key
    headers = {"apikey": key, "Content-Type": "application/octet-stream"}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = "Bearer " + key
    url = (
        s.supabase_url.rstrip("/")
        + "/storage/v1/object/"
        + quote(s.supabase_bucket, safe="")
        + "/"
        + quote(name, safe="")
    )
    try:
        response = httpx.request(method, url, headers=headers, content=content, timeout=20)
        response.raise_for_status()
        return response.content
    except httpx.HTTPError:
        raise HTTPException(503, "Private storage unavailable") from None
