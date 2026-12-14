"""BriefReady API.

POST /api/analyze  -> asks an LLM to classify a client request, then checks every quote
                      against the original text before returning it.
GET  /api/health   -> tells the frontend whether an AI key is configured.

If no key is set (or the provider fails) /api/analyze answers 503 and the frontend uses its
own rule engine, so the product never depends on a single provider.
"""
from dotenv import load_dotenv
load_dotenv()
import json
import os
import re
import time
from collections import defaultdict, deque
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

PROVIDER = os.getenv("LLM_PROVIDER", "").lower()  # gemini | openai | anthropic
MODEL = os.getenv("LLM_MODEL", "")
API_KEY = os.getenv("LLM_API_KEY", "")
BASE_URL = os.getenv("LLM_BASE_URL", "")  # OpenAI-compatible hosts (Groq, OpenRouter, ...)
DEFAULTS = {"gemini": "gemini-2.0-flash", "openai": "gpt-4o-mini", "anthropic": "claude-haiku-4-5"}
MAX_CHARS = 6000
RATE = int(os.getenv("RATE_LIMIT_PER_MIN", "12"))

app = FastAPI(title="BriefReady API", version="1.0")
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["*"])

_hits: dict[str, deque] = defaultdict(deque)


def ai_ready() -> bool:
    return bool(PROVIDER and API_KEY)


def model_name() -> str:
    return MODEL or DEFAULTS.get(PROVIDER, "")


class AnalyzeIn(BaseModel):
    text: str = Field(min_length=15, max_length=MAX_CHARS)


SYSTEM = """You review messages in which a client asks for project work. Your job is to separate what the client
actually said from what is vague and from what was never mentioned.

Return ONLY a JSON object, no prose, with this shape:
{
  "project_type": "web|app|logo|design|video|writing|data|software|other",
  "items": [
    {"label": "confirmed|unclear|missing",
     "category": "short lowercase topic, e.g. deadline, budget, style, feature, scope, platform",
     "title": "short human title",
     "quote": "EXACT words copied from the message (required for confirmed and unclear, empty for missing)",
     "reason": "one sentence on why it got this label",
     "question": "one question for the client (required for unclear and missing, empty for confirmed)",
     "priority": "high|medium|low"}
  ]
}

Rules:
- confirmed = the client stated it outright. unclear = the client wrote something but it can be read several ways
  (modern, ASAP, a few, etc.). missing = an important detail a brief needs that the message never gives.
- A quote must be copied character for character from the message. Never paraphrase inside a quote.
- Never turn a guess into a confirmed item. Do not add features the client did not mention (no cart, login or
  payments unless written). Such things may only appear as missing questions.
- Priority: high for deadline, budget, scope size and feature list; medium for style, platform, content and brand
  assets; low for nice-to-know items.
- Keep it to what matters: at most 30 items. Write in the same language as the message."""


def _extract_json(raw: str) -> dict:
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?|```$", "", raw, flags=re.M).strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", raw, re.S)
        if not m:
            raise
        return json.loads(m.group(0))


async def _call_llm(text: str) -> str:
    model = model_name()
    user = f"Client message:\n<<<\n{text}\n>>>"
    async with httpx.AsyncClient(timeout=90) as http:
        if PROVIDER == "gemini":
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            r = await http.post(
                url,
                headers={"x-goog-api-key": API_KEY},
                json={
                    "systemInstruction": {"parts": [{"text": SYSTEM}]},
                    "contents": [{"role": "user", "parts": [{"text": user}]}],
                    "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
                },
            )
            r.raise_for_status()
            parts = r.json()["candidates"][0]["content"]["parts"]
            return "".join(p.get("text", "") for p in parts if not p.get("thought"))
        if PROVIDER == "anthropic":
            r = await http.post(
                BASE_URL or "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": API_KEY, "anthropic-version": "2023-06-01"},
                json={"model": model, "max_tokens": 3000, "temperature": 0.1, "system": SYSTEM,
                      "messages": [{"role": "user", "content": user}]},
            )
            r.raise_for_status()
            return r.json()["content"][0]["text"]
        # openai-compatible
        r = await http.post(
            (BASE_URL or "https://api.openai.com/v1").rstrip("/") + "/chat/completions",
            headers={"Authorization": f"Bearer {API_KEY}"},
            json={"model": model, "temperature": 0.1, "response_format": {"type": "json_object"},
                  "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]},
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


def locate(text: str, quote: str):
    """Find `quote` in `text` (case and whitespace tolerant). Returns (start, end) or None."""
    quote = (quote or "").strip()
    if not quote:
        return None
    i = text.find(quote)
    if i >= 0:
        return i, i + len(quote)
    m = re.search(r"\s+".join(map(re.escape, quote.split())), text, re.I)
    return (m.start(), m.end()) if m else None


def verify(text: str, data: dict) -> dict:
    """Hold the model to the rule: no evidence in the original text, no 'confirmed'."""
    clean = []
    for it in (data.get("items") or [])[:40]:
        if not isinstance(it, dict):
            continue
        label = it.get("label") if it.get("label") in ("confirmed", "unclear", "missing") else "unclear"
        row = {
            "label": label,
            "category": str(it.get("category") or "other")[:40],
            "title": str(it.get("title") or "")[:140],
            "reason": str(it.get("reason") or "")[:400],
            "question": str(it.get("question") or "")[:400],
            "priority": it.get("priority") if it.get("priority") in ("high", "medium", "low") else "medium",
            "quote": "",
        }
        if label != "missing":
            pos = locate(text, str(it.get("quote") or ""))
            if pos:
                row["quote"] = text[pos[0]:pos[1]]
            else:
                row["quote"] = str(it.get("quote") or "")[:200]
                row["label"] = "unclear"
                row["unverified"] = True
        clean.append(row)
    ptype = data.get("project_type")
    ok_types = {"web", "app", "logo", "design", "video", "writing", "data", "software", "other"}
    return {"project_type": ptype if ptype in ok_types else "other", "items": clean}


@app.get("/api/health")
async def health():
    return {"ok": True, "ai": ai_ready(), "model": model_name() if ai_ready() else ""}


@app.post("/api/analyze")
async def analyze(body: AnalyzeIn, request: Request):
    if not ai_ready():
        raise HTTPException(503, "AI is not configured on this server")
    ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "x")).split(",")[0].strip()
    now = time.time()
    q = _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= RATE:
        raise HTTPException(429, "Too many requests, try again in a minute")
    q.append(now)

    text = body.text.strip()
    try:
        raw = await _call_llm(text)
        data = _extract_json(raw)
    except (httpx.HTTPError, json.JSONDecodeError, KeyError, IndexError):
        raise HTTPException(502, "The AI provider did not return usable output")
    out = verify(text, data)
    out["model"] = model_name()
    return out


# Optional: serve the built frontend from the same service (single-deploy option).
DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    async def spa(path: str):
        f = (DIST / path).resolve()
        if path and f.is_file() and DIST in f.parents:
            return FileResponse(f)
        return FileResponse(DIST / "index.html")
