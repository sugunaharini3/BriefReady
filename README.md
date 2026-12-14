# BriefReady — team CYPHORA

Paste a vague client message. Get back what is **Confirmed**, **Unclear** and **Missing**, each with the client's own
words as evidence, plus an editable brief, a deliverables checklist and prioritised questions for the client.

## How it works
- `frontend/` — React + Vite + Tailwind. Contains a rule engine (`src/engine`) that works fully in the browser.
- `backend/` — FastAPI. `/api/analyze` asks an LLM for structured JSON, then **verifies every quote against the original text**;
  unverifiable "confirmed" items are demoted to "unclear" and flagged. No key set → 503 → frontend uses the rule engine.
- Nothing is stored on a server. The session is kept in the browser's localStorage only.

## Run locally
```bash
cd backend && pip install -r requirements.txt && uvicorn main:app --reload      # http://localhost:8000
cd frontend && npm install && npm run dev                                       # http://localhost:5173 (proxies /api)
```
Optional AI: copy `backend/.env.example` values into your environment (e.g. a free Gemini key).

## Tests
```bash
cd backend && python -m pytest -q
cd frontend && node tests/engine.test.mjs
```

## Deploy (10 minutes)
1. **Frontend → Vercel**: import repo, Root Directory `frontend`, framework Vite. Add env `VITE_API_URL` = your Render URL (after step 2; redeploy).
2. **Backend → Render**: New Web Service, Root Directory `backend`, build `pip install -r requirements.txt`,
   start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Env: `LLM_PROVIDER`, `LLM_API_KEY`, `ALLOWED_ORIGINS`.
The frontend alone is already a working product; the backend adds AI analysis.
