import httpx
import pytest
from fastapi import HTTPException

from app.core.config import get_settings
from app.services import llm, supabase, telegram


@pytest.fixture
def cfg(monkeypatch):
    s = get_settings()
    for key, val in {
        "supabase_url": "https://sample.supabase.co",
        "supabase_publishable_key": "public",
        "supabase_storage_key": "sb_secret_fixture",
        "supabase_bucket": "uploads",
        "telegram_bot_token": "123456:dummy",
        "openrouter_fallback": True,
    }.items():
        monkeypatch.setattr(s, key, val)
    return s


def test_gateway_and_duplicate_telegram_update(client, monkeypatch, cfg):
    monkeypatch.setattr(cfg, "origin_secret", "g" * 32)
    assert client.get("/api/public/branding").status_code == 403
    calls = []

    async def api(method, payload, **kwargs):
        calls.append(method)
        return {"ok": True}

    monkeypatch.setattr(telegram, "_api", api)
    headers = {
        "X-Intake-Origin": cfg.origin_secret,
        "X-Telegram-Bot-Api-Secret-Token": cfg.telegram_webhook_secret,
    }
    data = {"update_id": 789100, "message": {"chat": {"id": 42}, "text": "/help"}}
    for i in range(2):
        res = client.post("/api/webhook/telegram", headers=headers, json=data)
        assert res.status_code == 200
        assert bool(res.json().get("duplicate")) == bool(i)
    assert calls == ["sendMessage"]
    assert client.post("/internal/maintenance", headers=headers).status_code == 200


@pytest.mark.parametrize(
    ("verified", "known", "expected"), [(True, True, 200), (False, True, 401), (True, False, 401)]
)
def test_supabase_staff(client, cfg, monkeypatch, verified, known, expected):
    monkeypatch.setattr(cfg, "supabase_auth", True)
    email = cfg.admin_email if known else "stranger@example.org"

    def login(url, **kw):
        assert kw["headers"]["apikey"] == "public"
        assert kw["params"]["grant_type"] == "password"
        return httpx.Response(
            200,
            request=httpx.Request("POST", url),
            json={
                "access_token": "test",
                "user": {"email": email, "email_confirmed_at": "now" if verified else None},
            },
        )

    monkeypatch.setattr(httpx, "post", login)
    r = client.post("/api/auth/login", json={"email": email, "password": "test-password"})
    assert r.status_code == expected


def test_private_upload(client, auth_headers, cfg, monkeypatch):
    saved = {}

    def storage(method, url, **kw):
        assert url.startswith(cfg.supabase_url + "/storage/v1/object/uploads/")
        assert kw["headers"]["apikey"] == cfg.supabase_storage_key
        if method == "POST":
            saved[url] = kw["content"]
        return httpx.Response(200, request=httpx.Request(method, url), content=saved[url])

    monkeypatch.setattr(httpx, "request", storage)
    start = client.post(
        "/api/chat/start", json={"name": "Test", "language": "en", "email": "visitor@example.org"}
    )
    cid = start.json()["conversation_id"]
    upload = client.post(f"/api/chat/{cid}/upload", files={"file": ("test.txt", b"private")})
    assert upload.status_code == 201
    path = "/api/chat/attachments/" + str(upload.json()["id"])
    assert client.get(path).status_code == 401
    assert client.get(path, headers=auth_headers).content == b"private"
    with pytest.raises(HTTPException):
        supabase.object_request("GET", "../escape")


@pytest.mark.anyio
@pytest.mark.parametrize("code", [401, 404, 429, 503])
async def test_free_fallback(cfg, monkeypatch, code):
    models = []

    async def provider(messages, config, system):
        models.append(config.model)
        if len(models) == 1:
            httpx.Response(code, request=httpx.Request("POST", "https://example.org")).raise_for_status()
        return "OK"

    monkeypatch.setattr(llm, "_openai_compatible", provider)
    config = llm.LLMConfig(provider="openrouter", model="example:free", api_key="test")
    if code == 401:
        with pytest.raises(llm.LLMError, match="401"):
            await llm.complete([], config)
        assert len(models) == 1
    else:
        assert await llm.complete([], config) == "OK"
        assert models == ["example:free", "openrouter/free"]


def test_admin_probe(client, auth_headers, monkeypatch, cfg):
    assert client.get("/api/operations").status_code == 401

    async def fake(self, url):
        info = {"url": "https://example.org/api/webhook/telegram", "pending_update_count": 0}
        return httpx.Response(200, json={"ok": True, "result": info})

    monkeypatch.setattr(httpx.AsyncClient, "get", fake)
    result = client.post("/api/operations/probe", headers=auth_headers)
    assert result.status_code == 200
    rows = {i["name"]: i["status"] for i in result.json()}
    assert rows["Telegram"] == "OK"
    assert rows["AI"] == "SKIP"
    assert cfg.telegram_bot_token not in result.text


def test_reply_failure_retries_without_reapplying_command(client, monkeypatch, cfg):
    monkeypatch.setattr(cfg, "origin_secret", "g" * 32)
    headers = {
        "X-Intake-Origin": cfg.origin_secret,
        "X-Telegram-Bot-Api-Secret-Token": cfg.telegram_webhook_secret,
    }
    data = {"update_id": 789101, "message": {"chat": {"id": 42}, "text": "/help"}}
    calls = []
    handled = []
    actual = telegram.handle_update

    async def handler(*args):
        handled.append(1)
        return await actual(*args)

    async def fake_post(self, url, **kw):
        calls.append(kw["json"]["text"])
        return httpx.Response(200, json={"ok": len(calls) > 1})

    monkeypatch.setattr(telegram, "handle_update", handler)
    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    for status in (503, 200, 200):
        assert client.post("/api/webhook/telegram", headers=headers, json=data).status_code == status
    assert len(handled) == 1 and len(calls) == 2 and calls[0] == calls[1]
