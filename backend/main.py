"""
NutriMedAI Backend API
FastAPI server for food image analysis (OpenAI GPT-4 Vision) + user auth and per-user analyses.
"""

import os
import logging
import base64
import sqlite3
import uuid
from pathlib import Path
from datetime import datetime
from contextlib import contextmanager
from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import Response
from starlette.requests import Request
from pydantic import BaseModel
from typing import Optional, List
from auth.router import router as auth_router
from auth.router import require_user
from auth.security import decode_token, hash_password, verify_password
from db.mongo import close_mongo, init_mongo

from services.openai_service import (
    OpenAIServiceError,
    analyze_food_structured,
    analyze_food_text,
    chat_assistant,
    generate_meal_plan,
    load_config,
    validate_image_bytes,
)

# Load .env from backend folder or project root (override so restarts pick up new keys)
_ENV_PATH = Path(__file__).resolve().parent / ".env"
_ROOT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
try:
    from dotenv import load_dotenv

    def _load_env() -> None:
        if _ENV_PATH.exists():
            load_dotenv(_ENV_PATH, override=True)
        elif _ROOT_ENV_PATH.exists():
            load_dotenv(_ROOT_ENV_PATH, override=True)

    _load_env()
except ImportError:
    def _load_env() -> None:
        pass

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("uvicorn.error")

app = FastAPI(title="NutriMedAI API", version="1.0")

_cors_origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "https://nutri-medi-ai.vercel.app",
    "https://frontend-alpha-blush-36.vercel.app",
]
if os.environ.get("CORS_ORIGINS"):
    _cors_origins.extend(o.strip() for o in os.environ["CORS_ORIGINS"].split(",") if o.strip())

# CORS — allow Vite, Vercel, and Cloudflare quick tunnels used for phone testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=r"^https://[a-zA-Z0-9.-]+\.(vercel\.app|trycloudflare\.com|loca\.lt)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

app.include_router(auth_router)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    # Use both logger and print to ensure Railway captures output
    logger.info("REQ %s %s", request.method, request.url.path)
    print(f"REQ {request.method} {request.url.path}")
    try:
        response = await call_next(request)
    except Exception:
        logger.exception("Unhandled request error")
        print("Unhandled request error")
        raise
    logger.info("RES %s %s -> %s", request.method, request.url.path, response.status_code)
    print(f"RES {request.method} {request.url.path} -> {response.status_code}")
    return response


def ensure_global_admin():
    """Optional shared admin account (MongoDB or SQLite fallback)."""
    from auth import users as user_store

    email = GLOBAL_ADMIN_EMAIL
    if not email:
        return
    existing = user_store.find_by_email(email)
    if existing:
        if not verify_password(GLOBAL_ADMIN_PASSWORD, existing.get("password_hash")):
            # Recreate via password reset is store-specific; skip noisy resets on fallback
            logger.info("Global admin exists: %s", email)
        return
    try:
        user_store.create_email_user(
            full_name="NutriMed Admin",
            email=email,
            password_hash=hash_password(GLOBAL_ADMIN_PASSWORD),
        )
        logger.info("Global admin user created: %s", email)
        print(f"Global admin user created: {email}")
    except Exception:
        logger.exception("Could not create global admin")


@app.on_event("startup")
async def log_startup():
    init_mongo()
    ensure_global_admin()
    cfg = load_openai_config()
    logger.info(
        "OpenAI configured=%s chat_model=%s vision_model=%s",
        cfg.configured,
        cfg.chat_model,
        cfg.vision_model,
    )
    print(f"OpenAI API key configured: {cfg.configured}")
    if not cfg.configured:
        logger.warning("OPENAI_API_KEY missing — AI endpoints will return 503 until configured.")
        print("WARNING: OPENAI_API_KEY missing — AI endpoints unavailable until set in backend/.env")
    logger.info("NutriMedAI startup complete")
    print("NutriMedAI startup complete")


@app.on_event("shutdown")
async def on_shutdown():
    close_mongo()


def get_openai_api_key() -> str:
    """Read API key fresh from env (reloads .env) so updates apply without stale imports."""
    _load_env()
    return os.environ.get("OPENAI_API_KEY", "").strip()


def load_openai_config():
    _load_env()
    return load_config()


OPENAI_API_KEY = get_openai_api_key()
# Prefer OPENAI_MODEL; OPENAI_VISION_MODEL can override vision separately.
OPENAI_VISION_MODEL = (
    os.environ.get("OPENAI_VISION_MODEL", "").strip()
    or os.environ.get("OPENAI_MODEL", "").strip()
    or "gpt-4o-mini"
)

# Legacy SQLite path — still used for analyses history (users now live in MongoDB)
_default_db_path = Path(__file__).resolve().parent / "data" / "nutrimedai.db"
DB_PATH = Path(os.environ.get("DB_PATH", str(_default_db_path)))
security = HTTPBearer(auto_error=False)

# Global admin login (single shared account in MongoDB)
GLOBAL_ADMIN_EMAIL = os.environ.get("GLOBAL_ADMIN_EMAIL", "nutriai@admin.com").strip().lower()
GLOBAL_ADMIN_PASSWORD = os.environ.get("GLOBAL_ADMIN_PASSWORD", "nutriai@admin")
GLOBAL_ADMIN_ID = "00000000-0000-0000-0000-000000000001"


def _ensure_db_dir():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)


@contextmanager
def get_db():
    _ensure_db_dir()
    try:
        conn = sqlite3.connect(DB_PATH)
    except Exception:
        logger.exception("DB connection failed at %s", DB_PATH)
        raise
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                dish_name TEXT NOT NULL,
                analysis_text TEXT NOT NULL,
                preview TEXT,
                created_at TEXT NOT NULL,
                current_conditions TEXT DEFAULT '',
                concerned_conditions TEXT DEFAULT '',
                user_description TEXT DEFAULT '',
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)
        conn.commit()
        # Add columns for existing DBs (ignore if already exist)
        for col in ("current_conditions", "concerned_conditions", "user_description"):
            try:
                conn.execute(f"ALTER TABLE analyses ADD COLUMN {col} TEXT DEFAULT ''")
                conn.commit()
            except sqlite3.OperationalError:
                pass
        yield conn
    except Exception:
        logger.exception("DB init/query failed")
        raise
    finally:
        conn.close()


def get_current_user_id(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Optional[str]:
    if not credentials:
        return None
    payload = decode_token(credentials.credentials)
    if payload is None:
        return None
    return payload.get("sub")


CONDITION_OPTIONS = [
    "Diabetes", "Hypertension (High BP)", "Heart disease", "Kidney disease",
    "Obesity / Weight management", "Celiac disease", "Lactose intolerance",
    "GERD / Acid reflux", "High cholesterol", "Thyroid disorder",
    "None / No current conditions",
]


def build_prompt(current_conditions: str, concerned_conditions: str, has_current: bool, has_concerned: bool) -> str:
    current_ins = (
        "For the user's current condition(s), include: (1) REASONING: why this food is problematic or beneficial. (2) If NOT ideal: what they can do to make it safer (use action verbs: Use less sauce, Stick to one fillet, Skip the salt). Add portion when relevant (e.g. Stick to 1 small portion). (3) If good: what specifically is good for their condition. For serious conditions (heart disease, kidney disease, diabetes on medication), if the food is high-impact add one point starting with [Ask your doctor]. Mark the single most critical point with [Important] at the start. One idea per point."
        if has_current else "User has no current conditions. Write 1–2 sentences of general health advice for this food."
    )
    concerned_ins = (
        "For prevention: (1) REASONING: why this food could be a concern or why it's okay. (2) If concerns: what to do (action verbs: Use less sauce, Choose grilled not fried). Add portion when relevant. (3) If good for prevention: what helps. Add [Ask your doctor] for high-impact cases when relevant. Mark the most critical point with [Important]. One idea per point."
        if has_concerned else "No specific concerns. Write 1–2 sentences of brief preventive tips for this food."
    )
    return f"""You are a nutrition expert. Analyze this food image. Use plain text only. No markdown, asterisks, or bold.

USER'S MEDICAL PROFILE:
- Current medical condition: {current_conditions}
- Concerned conditions: {concerned_conditions}

Respond with exactly these parts. Use the exact headers below.

---
DISH:
First line only: name the food/dish in the image in a short, clear way (e.g. "Grilled chicken salad", "Margherita pizza"). One line, no period.

---
FOOD SUMMARY:
One to two sentences describing this food overall: main ingredients, portion sense, and a brief takeaway. Max two lines.

---
KEY METRICS:
One short line, this format (use | as separator):
Calories: X-X kcal | Protein: Xg | Carbs: Xg | Fat: Xg | Fiber: Xg | Sugar: Xg | Sodium: Xmg

---
CURRENT CONDITION SUMMARY:
{current_ins}
First block = TL;DR (ingredient-wise): For each main ingredient or component of the dish (e.g. rice, meat, sauce, spices, vegetables), give one short line: ingredient name followed by takeaway for their condition (e.g. "Rice: okay in moderate portion." "Sauce: high sodium – use less." "Chicken: good protein."). One line per ingredient, 3–6 lines total. Then 3–6 detailed points. Prefix each of those with exactly one of: [Reasoning] [Action] [Benefit] [Ask your doctor] [Important]. One idea per point. No asterisks, no bold.

---
CONCERNED CONDITION SUMMARY:
{concerned_ins}
First block = TL;DR (ingredient-wise): Same format – one line per main ingredient with takeaway for prevention (e.g. "Oil: moderate; choose less if possible." "Fish: beneficial."). 3–6 lines. Then 3–6 detailed points with prefixes [Reasoning] [Action] [Benefit] [Ask your doctor] [Important]. No asterisks, no bold.

---
ALTERNATIVES:
1–2 short suggestions for a similar but safer option. One per line. Examples: "Grilled instead of fried." "Request sauce on the side." "Try half portion with a side salad."

---
NUTRITION SCORE:
One line only: "X/100" where X is an integer from 0 to 100 (overall how suitable this meal is for the user's profile; 100 = excellent, 0 = poor). Example: "65/100"."""


@app.get("/")
def root():
    cfg = load_openai_config()
    return {
        "message": "NutriMedAI API",
        "status": "ok",
        "openai_configured": cfg.configured,
        "models": {
            "chat": cfg.chat_model,
            "vision": cfg.vision_model,
        },
    }


@app.get("/health/ai")
def ai_health():
    """Safe status check — never returns the API key."""
    cfg = load_openai_config()
    return {
        "configured": cfg.configured,
        "chat_model": cfg.chat_model,
        "vision_model": cfg.vision_model,
        "timeout_seconds": cfg.timeout_seconds,
        "max_output_tokens": cfg.max_output_tokens,
    }


# ----- Per-user analyses (SQLite) — auth users are in MongoDB -----
class AnalysisCreate(BaseModel):
    dish_name: str
    analysis: str
    preview: Optional[str] = None
    current_conditions: Optional[str] = ""
    concerned_conditions: Optional[str] = ""
    user_description: Optional[str] = ""


class AnalysisPatch(BaseModel):
    dish_name: Optional[str] = None


@app.get("/analyses", response_model=List[dict])
def list_analyses(user_id: str = Depends(require_user)):
    with get_db() as conn:
        rows = conn.execute(
            """SELECT id, dish_name, analysis_text, preview, created_at,
                      COALESCE(current_conditions, '') AS current_conditions,
                      COALESCE(concerned_conditions, '') AS concerned_conditions,
                      COALESCE(user_description, '') AS user_description
               FROM analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 50""",
            (user_id,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "dishName": r["dish_name"],
            "analysis": r["analysis_text"],
            "preview": r["preview"],
            "date": r["created_at"],
            "currentConditions": r["current_conditions"],
            "concernedConditions": r["concerned_conditions"],
            "userDescription": r["user_description"],
        }
        for r in rows
    ]


@app.post("/analyses")
def create_analysis(body: AnalysisCreate, user_id: str = Depends(require_user)):
    aid = str(uuid.uuid4())
    created = datetime.utcnow().isoformat()
    cc = (body.current_conditions or "").strip()
    coc = (body.concerned_conditions or "").strip()
    ud = (body.user_description or "").strip()
    with get_db() as conn:
        conn.execute(
            """INSERT INTO analyses (id, user_id, dish_name, analysis_text, preview, created_at, current_conditions, concerned_conditions, user_description)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (aid, user_id, body.dish_name, body.analysis, body.preview, created, cc, coc, ud),
        )
        conn.commit()
    return {
        "id": aid,
        "dishName": body.dish_name,
        "analysis": body.analysis,
        "preview": body.preview,
        "date": created,
        "currentConditions": cc,
        "concernedConditions": coc,
        "userDescription": ud,
    }


@app.delete("/analyses/{analysis_id}")
def delete_analysis(analysis_id: str, user_id: str = Depends(require_user)):
    with get_db() as conn:
        cur = conn.execute("DELETE FROM analyses WHERE id = ? AND user_id = ?", (analysis_id, user_id))
        conn.commit()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return {"ok": True}


@app.patch("/analyses/{analysis_id}")
def patch_analysis(analysis_id: str, body: AnalysisPatch, user_id: str = Depends(require_user)):
    if body.dish_name is None:
        return {"ok": True}
    with get_db() as conn:
        cur = conn.execute(
            "UPDATE analyses SET dish_name = ? WHERE id = ? AND user_id = ?",
            (body.dish_name.strip(), analysis_id, user_id),
        )
        conn.commit()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return {"ok": True}


@app.delete("/analyses")
def delete_all_analyses(user_id: str = Depends(require_user)):
    with get_db() as conn:
        conn.execute("DELETE FROM analyses WHERE user_id = ?", (user_id,))
        conn.commit()
    return {"ok": True}


def _raise_ai(exc: Exception) -> None:
    if isinstance(exc, OpenAIServiceError):
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    if isinstance(exc, HTTPException):
        raise exc
    logger.exception("Unexpected AI endpoint error")
    raise HTTPException(status_code=502, detail="AI service temporarily unavailable.")


class ChatMessageIn(BaseModel):
    role: str
    content: str = ""
    text: Optional[str] = None


class ChatBody(BaseModel):
    message: str
    history: Optional[List[ChatMessageIn]] = None
    context: Optional[dict] = None


class MealPlanBody(BaseModel):
    goals: Optional[dict] = None
    conditions: Optional[str] = ""
    avoid: Optional[str] = ""


# ----- Analyze (no auth required; frontend can call with or without user) -----
@app.post("/analyze")
async def analyze(
    file: UploadFile = File(...),
    current_conditions: str = Form("No current medical conditions"),
    concerned_conditions: str = Form("None specified"),
    user_description: Optional[str] = Form(""),
):
    """Legacy plain-text nutrition report (vision)."""
    try:
        contents = await file.read()
        mime = validate_image_bytes(contents, file.content_type or "")
        img_base64 = base64.b64encode(contents).decode()
        result = await analyze_food_text(
            image_base64=img_base64,
            mime=mime,
            current_conditions=current_conditions or "No current medical conditions",
            concerned_conditions=concerned_conditions or "None specified",
            user_description=user_description or "",
        )
        return {"analysis": result["analysis"], "model": result.get("model"), "usage": result.get("usage")}
    except Exception as exc:
        _raise_ai(exc)


@app.post("/analyze/meal")
async def analyze_meal(
    file: UploadFile = File(...),
    current_conditions: str = Form("No current medical conditions"),
    concerned_conditions: str = Form("None specified"),
    user_description: Optional[str] = Form(""),
):
    """Structured meal estimate for the Scan screen."""
    try:
        contents = await file.read()
        mime = validate_image_bytes(contents, file.content_type or "")
        img_base64 = base64.b64encode(contents).decode()
        result = await analyze_food_structured(
            image_base64=img_base64,
            mime=mime,
            current_conditions=current_conditions or "No current medical conditions",
            concerned_conditions=concerned_conditions or "None specified",
            user_description=user_description or "",
        )
        return result
    except Exception as exc:
        _raise_ai(exc)


@app.post("/chat")
async def chat(body: ChatBody):
    """Nutrition wellness assistant with optional local day context."""
    try:
        history = []
        for item in body.history or []:
            history.append(
                {
                    "role": item.role,
                    "content": (item.content or item.text or "").strip(),
                }
            )
        result = await chat_assistant(
            message=body.message,
            history=history,
            context=body.context or {},
        )
        return result
    except Exception as exc:
        _raise_ai(exc)


@app.post("/meal-plan")
async def meal_plan(body: MealPlanBody):
    """AI one-day meal plan (approximate)."""
    try:
        goals = body.goals or {
            "calories": 2000,
            "protein": 120,
            "carbs": 220,
            "fat": 65,
            "fibre": 30,
        }
        result = await generate_meal_plan(
            goals=goals,
            conditions=body.conditions or "",
            avoid=body.avoid or "",
        )
        return result
    except Exception as exc:
        _raise_ai(exc)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
