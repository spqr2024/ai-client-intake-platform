import httpx
import pytest

from app import doctor
from app.services import llm


@pytest.mark.parametrize("model", ["", "openai/gpt-oss-20b:free", "custom"])
def test_free_default_and_explicit_selection(model, monkeypatch):
    monkeypatch.setattr(llm.get_settings(), "ai_model", "")
    cfg = llm.resolve_config({"ai_provider": "openrouter", "ai_model": model, "ai_api_key": "test"})
    assert cfg.model == ("custom" if model == "custom" else "openrouter/free")


@pytest.mark.anyio
@pytest.mark.parametrize("status", [401, 403, 404, 429, 503])
async def test_redact_provider_error(monkeypatch, status):
    async def fail(*args):
        response = httpx.Response(status, request=httpx.Request("GET", "https://example.org/?key=private"))
        response.raise_for_status()

    monkeypatch.setattr(llm, "_gemini", fail)
    with pytest.raises(llm.LLMError, match=str(status)) as error:
        await llm.complete([], llm.LLMConfig(provider="gemini"))
    assert "private" not in str(error.value)


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        ({}, doctor.OK),
        ({"url": ""}, doctor.FAIL),
        ({"url": "https://example.org/other"}, doctor.FAIL),
        ({"allowed_updates": ["callback_query"]}, doctor.FAIL),
        ({"allowed_updates": ["message"]}, doctor.WARN),
        ({"pending_update_count": 1}, doctor.WARN),
        ({"last_error_message": "timeout"}, doctor.WARN),
    ],
)
def test_inbound_delivery(change, expected):
    info = {"url": "https://example.org/api/webhook/telegram", **change}
    assert doctor.webhook_status({"ok": True, "result": info}, production=True)[0] == expected


@pytest.mark.anyio
async def test_registered_bot_without_webhook_fails_production(monkeypatch):
    settings = doctor.get_settings()
    for name, value in {
        "environment": "production",
        "telegram_bot_token": "test",
        "telegram_webhook_secret": "secret",
        "telegram_chat_id": "",
    }.items():
        monkeypatch.setattr(settings, name, value)
    calls = []

    async def get(self, url):
        calls.append(url.rsplit("/", 1)[1])
        result = {"id": 1, "username": "sample"} if calls[-1] == "getMe" else {"url": ""}
        return httpx.Response(200, json={"ok": True, "result": result})

    monkeypatch.setattr(httpx.AsyncClient, "get", get)
    result = await doctor.check_telegram(False)
    assert calls == ["getMe", "getWebhookInfo"]
    assert (doctor.FAIL, "Telegram webhook") in [row[:2] for row in result]
