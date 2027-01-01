from app import main


def test_public_check_is_read_only(client):
    headers = {"Origin": "https://spqr2024.github.io"}
    check = client.get("/health", headers=headers)
    assert check.json() == {"status": "ok", "database": True}
    assert check.headers["access-control-allow-origin"] == headers["Origin"]
    assert "access-control-allow-credentials" not in check.headers
    assert "access-control-allow-origin" not in client.get("/health/ready", headers=headers).headers


def test_preflight_never_sends_or_logs_sensitive_details(monkeypatch, caplog):
    import asyncio
    from types import SimpleNamespace

    from app import doctor

    calls = []

    async def check(send_test):
        calls.append(send_test)
        return [("OK", "Telegram webhook", "private details")]

    monkeypatch.setattr(doctor, "check_telegram", check)
    monkeypatch.setattr(
        main, "get_settings", lambda: SimpleNamespace(telegram_bot_token="t", telegram_webhook_secret="s")
    )
    with caplog.at_level("INFO"):
        asyncio.run(main._telegram_preflight())
    assert calls == [False]
    assert "private details" not in caplog.text
