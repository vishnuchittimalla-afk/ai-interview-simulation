from app import main


def test_ready_when_provider_is_configured(monkeypatch, api):
    monkeypatch.setattr(main, "client", object())
    response = api.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "provider_configured": True}


def test_not_ready_when_provider_is_unconfigured(monkeypatch, api):
    monkeypatch.setattr(main, "client", None)
    response = api.get("/ready")
    assert response.status_code == 503
    assert response.json() == {"status": "not_ready", "provider_configured": False}
