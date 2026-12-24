# InterviewAI — FastAPI regression testing (Phase 7.7)

Copy `tests/`, `requirements-dev.txt`, and `pytest.ini` into the existing `ai-service/` directory. Keep your own `app/` and `.env`.

Activate your existing Python virtual environment and run from `ai-service/`:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Do not start FastAPI, Express, or MongoDB. TestClient runs FastAPI in-process, and test fixtures replace the Gemini client with deterministic responses. Real credentials are not needed. The suite assumes the Phase 7.4 difficulty validation and optional httpx2 timeout/transport exception fixes. If httpx2 is absent, the three httpx2-specific tests are skipped.

The tests assert API authentication, validation, weighted scoring, generated-question integrity, malformed-provider responses, fallback, and timeout handling. The prompt test checks serialization and instructions, not whether a real Gemini model resists prompt injection.
