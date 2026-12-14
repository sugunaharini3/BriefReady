"""Run: python -m pytest -q   (or: python test_api.py)"""
import asyncio
import main
from fastapi.testclient import TestClient

TEXT = "Build a modern shopping website quickly."


def test_locate_exact_and_loose():
    assert main.locate(TEXT, "shopping website") == (15, 31)
    assert main.locate(TEXT, "SHOPPING   website") == (15, 31)
    assert main.locate(TEXT, "payment gateway") is None


def test_verify_demotes_invented_quotes():
    data = {"project_type": "web", "items": [
        {"label": "confirmed", "title": "Website", "quote": "shopping website"},
        {"label": "confirmed", "title": "Payments", "quote": "with a payment gateway"},
        {"label": "missing", "title": "Deadline", "question": "By when?"},
    ]}
    out = main.verify(TEXT, data)
    assert out["items"][0]["label"] == "confirmed"
    assert out["items"][1]["label"] == "unclear" and out["items"][1]["unverified"] is True
    assert out["items"][2]["label"] == "missing"


def test_no_key_gives_503_and_health_says_so():
    main.API_KEY = ""
    c = TestClient(main.app)
    assert c.get("/api/health").json()["ai"] is False
    assert c.post("/api/analyze", json={"text": TEXT}).status_code == 503


def test_full_path_with_fake_llm():
    main.PROVIDER, main.API_KEY = "gemini", "x"
    async def fake(_):
        return '```json\n{"project_type":"web","items":[{"label":"confirmed","quote":"modern","title":"x"},{"label":"unclear","quote":"modern","title":"Style","question":"What is modern?"}]}\n```'
    main._call_llm = fake
    c = TestClient(main.app)
    r = c.post("/api/analyze", json={"text": TEXT}).json()
    assert r["items"][0]["quote"] == "modern" and r["model"]
    assert c.post("/api/analyze", json={"text": "short"}).status_code == 422


if __name__ == "__main__":
    import pytest, sys
    sys.exit(pytest.main([__file__, "-q"]))
