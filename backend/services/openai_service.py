"""
Central OpenAI integration for NutriMedAI.

API keys stay on the server. Callers never receive credentials.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
from dataclasses import dataclass
from typing import Any, Optional

from pathlib import Path

from openai import APIConnectionError, APIStatusError, APITimeoutError, AsyncOpenAI, RateLimitError

logger = logging.getLogger("uvicorn.error")


def _ensure_dotenv() -> None:
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    backend_env = Path(__file__).resolve().parent.parent / ".env"
    root_env = Path(__file__).resolve().parent.parent.parent / ".env"
    if backend_env.exists():
        load_dotenv(backend_env, override=False)
    elif root_env.exists():
        load_dotenv(root_env, override=False)

MAX_MESSAGE_CHARS = 2000
MAX_HISTORY_MESSAGES = 8
MAX_IMAGE_BYTES = 4_500_000
DEFAULT_CHAT_TOKENS = 700
DEFAULT_VISION_TOKENS = 1200
DEFAULT_PLAN_TOKENS = 1400
MAX_RETRIES = 2
RETRY_BACKOFF_SEC = 1.2


class OpenAINotConfigured(Exception):
    """Raised when OPENAI_API_KEY is missing."""


class OpenAIServiceError(Exception):
    """Mapped OpenAI / network failure with HTTP-friendly attributes."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass
class OpenAIConfig:
    api_key: str
    chat_model: str
    vision_model: str
    timeout_seconds: float
    max_output_tokens: int

    @property
    def configured(self) -> bool:
        return bool(self.api_key)


def load_config() -> OpenAIConfig:
    """Load OpenAI settings from environment (never log the key)."""
    _ensure_dotenv()
    key = os.environ.get("OPENAI_API_KEY", "").strip()
    chat_model = (
        os.environ.get("OPENAI_MODEL", "").strip()
        or os.environ.get("OPENAI_CHAT_MODEL", "").strip()
        or "gpt-4o-mini"
    )
    vision_model = (
        os.environ.get("OPENAI_VISION_MODEL", "").strip()
        or chat_model
        or "gpt-4o-mini"
    )
    timeout = float(os.environ.get("OPENAI_TIMEOUT_SECONDS", "60") or 60)
    max_tokens = int(os.environ.get("OPENAI_MAX_OUTPUT_TOKENS", "1200") or 1200)
    return OpenAIConfig(
        api_key=key,
        chat_model=chat_model,
        vision_model=vision_model,
        timeout_seconds=max(10.0, min(timeout, 120.0)),
        max_output_tokens=max(256, min(max_tokens, 2500)),
    )


def _client(config: OpenAIConfig) -> AsyncOpenAI:
    if not config.api_key:
        raise OpenAINotConfigured("OpenAI API key not configured. Set OPENAI_API_KEY in backend/.env.")
    return AsyncOpenAI(api_key=config.api_key, timeout=config.timeout_seconds)


def _map_exception(exc: Exception) -> OpenAIServiceError:
    if isinstance(exc, OpenAINotConfigured):
        return OpenAIServiceError(str(exc), status_code=503)
    if isinstance(exc, OpenAIServiceError):
        return exc
    if isinstance(exc, RateLimitError):
        return OpenAIServiceError("OpenAI rate limit or quota exceeded. Try again later.", status_code=429)
    if isinstance(exc, APITimeoutError):
        return OpenAIServiceError("OpenAI request timed out. Try again.", status_code=504)
    if isinstance(exc, APIConnectionError):
        return OpenAIServiceError("Could not reach OpenAI. Check network connectivity.", status_code=502)
    if isinstance(exc, APIStatusError):
        code = getattr(exc, "status_code", 502) or 502
        msg = "OpenAI API error"
        if code in (401, 403):
            msg = "OpenAI API key invalid or missing. Check OPENAI_API_KEY."
            code = 503
        elif code == 429:
            msg = "OpenAI rate limit or quota exceeded. Try again later."
        else:
            # Never echo full upstream payload (may contain sensitive details)
            msg = f"OpenAI API error (HTTP {code})."
        return OpenAIServiceError(msg, status_code=min(max(code, 400), 599))
    text = str(exc).lower()
    if "api_key" in text or "authentication" in text or "incorrect api key" in text:
        return OpenAIServiceError("OpenAI API key invalid or missing. Check OPENAI_API_KEY.", status_code=503)
    if "rate" in text or "quota" in text:
        return OpenAIServiceError("OpenAI rate limit or quota exceeded. Try again later.", status_code=429)
    logger.exception("Unhandled OpenAI service error")
    return OpenAIServiceError("AI service temporarily unavailable.", status_code=502)


def _extract_json(text: str) -> dict[str, Any]:
    raw = (text or "").strip()
    if not raw:
        raise OpenAIServiceError("Empty AI response.", status_code=502)
    # Prefer fenced JSON
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw, re.IGNORECASE)
    if fence:
        raw = fence.group(1).strip()
    try:
        data = json.loads(raw)
        if isinstance(data, dict):
            return data
    except json.JSONDecodeError:
        pass
    start = raw.find("{")
    end = raw.rfind("}")
    if start >= 0 and end > start:
        try:
            data = json.loads(raw[start : end + 1])
            if isinstance(data, dict):
                return data
        except json.JSONDecodeError:
            pass
    raise OpenAIServiceError("AI returned an invalid JSON response.", status_code=502)


async def _create_with_retry(
    client: AsyncOpenAI,
    *,
    model: str,
    messages: list[dict[str, Any]],
    max_tokens: int,
    temperature: float = 0.4,
    response_format: Optional[dict[str, str]] = None,
) -> tuple[str, Optional[dict[str, int]]]:
    last_exc: Exception | None = None
    for attempt in range(MAX_RETRIES + 1):
        try:
            kwargs: dict[str, Any] = {
                "model": model,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
            }
            if response_format:
                kwargs["response_format"] = response_format
            response = await client.chat.completions.create(**kwargs)
            content = (response.choices[0].message.content or "").strip()
            usage = None
            if response.usage:
                usage = {
                    "prompt_tokens": int(response.usage.prompt_tokens or 0),
                    "completion_tokens": int(response.usage.completion_tokens or 0),
                    "total_tokens": int(response.usage.total_tokens or 0),
                }
                logger.info(
                    "OpenAI usage model=%s prompt=%s completion=%s total=%s",
                    model,
                    usage["prompt_tokens"],
                    usage["completion_tokens"],
                    usage["total_tokens"],
                )
            return content, usage
        except (RateLimitError, APIConnectionError, APITimeoutError) as exc:
            last_exc = exc
            if attempt >= MAX_RETRIES:
                break
            await asyncio.sleep(RETRY_BACKOFF_SEC * (attempt + 1))
        except Exception as exc:
            raise _map_exception(exc) from exc
    raise _map_exception(last_exc or Exception("OpenAI request failed"))


NUTRITION_SYSTEM = """You are NutriMed, a careful nutrition and general wellness information assistant.
Rules:
- Give evidence-informed, practical nutrition guidance.
- Do not diagnose diseases or prescribe medications or dosages.
- Do not claim certainty when information is incomplete.
- If symptoms sound urgent (chest pain, fainting, severe breathing trouble, severe hypo/hyperglycemia, allergic reaction), tell the user to seek urgent medical care immediately.
- When medical decisions are needed, tell the user to consult a qualified clinician.
- Be concise, clear, and supportive. Use plain language.
- If essential details are missing (portion, conditions, goals), ask a brief clarifying question.
- Never invent lab-accurate nutrient values; label estimates clearly."""


STRUCTURED_MEAL_PROMPT = """Analyze the food image and return ONLY valid JSON (no markdown) with this shape:
{
  "name": "short dish name",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "fibre": number,
  "sugar": number,
  "sodium_mg": number,
  "ingredients": "comma-separated main ingredients",
  "confidence": "low" | "medium" | "high",
  "uncertainty": "one sentence on what is uncertain",
  "summary": "1-2 sentence food summary",
  "nutrition_score": integer 0-100,
  "alternatives": ["safer option 1", "safer option 2"],
  "condition_notes": "brief notes for the user's conditions, or empty string",
  "needs_clarification": boolean,
  "clarifying_question": "question if needs_clarification else empty string"
}

Guidelines:
- Values are approximate estimates for a single typical serving visible in the image.
- If the image is unclear, set confidence to "low", use conservative round numbers, and set needs_clarification true.
- Never invent precise lab values. Prefer honest ranges via uncertainty text.
- fibre means dietary fiber in grams.
- Keep name under 60 characters."""


def build_legacy_analysis_prompt(
    current_conditions: str,
    concerned_conditions: str,
    has_current: bool,
    has_concerned: bool,
) -> str:
    current_ins = (
        "For the user's current condition(s), include: (1) REASONING: why this food is problematic or beneficial. (2) If NOT ideal: what they can do to make it safer. (3) If good: what specifically is good. Mark critical points with [Important]. One idea per point."
        if has_current
        else "User has no current conditions. Write 1–2 sentences of general health advice for this food."
    )
    concerned_ins = (
        "For prevention: (1) REASONING: why this food could be a concern or why it's okay. (2) Actionable tips. Mark the most critical point with [Important]."
        if has_concerned
        else "No specific concerns. Write 1–2 sentences of brief preventive tips for this food."
    )
    return f"""You are a nutrition expert. Analyze this food image. Use plain text only. No markdown, asterisks, or bold.

USER'S MEDICAL PROFILE:
- Current medical condition: {current_conditions}
- Concerned conditions: {concerned_conditions}

Respond with exactly these parts. Use the exact headers below.

---
DISH:
First line only: name the food/dish.

---
FOOD SUMMARY:
One to two sentences.

---
KEY METRICS:
Calories: X kcal | Protein: Xg | Carbs: Xg | Fat: Xg | Fiber: Xg | Sugar: Xg | Sodium: Xmg

---
CURRENT CONDITION SUMMARY:
{current_ins}

---
CONCERNED CONDITION SUMMARY:
{concerned_ins}

---
ALTERNATIVES:
1–2 short suggestions.

---
NUTRITION SCORE:
One line only: "X/100"."""


async def analyze_food_text(
    *,
    image_base64: str,
    mime: str,
    current_conditions: str,
    concerned_conditions: str,
    user_description: str = "",
) -> dict[str, Any]:
    config = load_config()
    client = _client(config)
    has_current = bool(
        current_conditions
        and "no current" not in current_conditions.lower()
        and "none" not in current_conditions.lower()
    )
    has_concerned = bool(concerned_conditions and "none" not in concerned_conditions.lower())
    prompt = build_legacy_analysis_prompt(
        current_conditions, concerned_conditions, has_current, has_concerned
    )
    if user_description.strip():
        prompt = (
            f'USER\'S DESCRIPTION OR QUESTION:\n"{user_description.strip()[:MAX_MESSAGE_CHARS]}"\n\n---\n{prompt}'
        )
    content, usage = await _create_with_retry(
        client,
        model=config.vision_model,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{image_base64}"}},
                ],
            }
        ],
        max_tokens=min(config.max_output_tokens, DEFAULT_VISION_TOKENS),
        temperature=0.3,
    )
    return {"analysis": content, "usage": usage, "model": config.vision_model}


async def analyze_food_structured(
    *,
    image_base64: str,
    mime: str,
    current_conditions: str,
    concerned_conditions: str = "None specified",
    user_description: str = "",
) -> dict[str, Any]:
    config = load_config()
    client = _client(config)
    profile = f"Current conditions: {current_conditions or 'none'}. Concerned: {concerned_conditions or 'none'}."
    note = user_description.strip()[:MAX_MESSAGE_CHARS]
    text = f"{STRUCTURED_MEAL_PROMPT}\n\n{profile}"
    if note:
        text += f'\nUser note: "{note}"'
    content, usage = await _create_with_retry(
        client,
        model=config.vision_model,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": text},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{image_base64}"}},
                ],
            }
        ],
        max_tokens=min(config.max_output_tokens, 900),
        temperature=0.2,
        response_format={"type": "json_object"},
    )
    data = _extract_json(content)

    def num(key: str, default: float = 0.0) -> float:
        try:
            return float(data.get(key, default) or default)
        except (TypeError, ValueError):
            return default

    confidence = str(data.get("confidence") or "medium").lower()
    if confidence not in {"low", "medium", "high"}:
        confidence = "medium"

    meal = {
        "name": str(data.get("name") or "Scanned meal")[:80],
        "calories": round(max(0, num("calories"))),
        "protein": round(max(0, num("protein")), 1),
        "carbs": round(max(0, num("carbs")), 1),
        "fat": round(max(0, num("fat")), 1),
        "fibre": round(max(0, num("fibre", num("fiber"))), 1),
        "sugar": round(max(0, num("sugar")), 1),
        "sodium_mg": round(max(0, num("sodium_mg", num("sodium"))), 0),
        "ingredients": str(data.get("ingredients") or "")[:500],
        "confidence": confidence,
        "uncertainty": str(data.get("uncertainty") or "")[:400],
        "summary": str(data.get("summary") or "")[:500],
        "nutrition_score": int(max(0, min(100, num("nutrition_score", 50)))),
        "alternatives": [str(a)[:120] for a in (data.get("alternatives") or [])[:3] if str(a).strip()],
        "condition_notes": str(data.get("condition_notes") or "")[:600],
        "needs_clarification": bool(data.get("needs_clarification")),
        "clarifying_question": str(data.get("clarifying_question") or "")[:240],
        "estimated": True,
    }
    return {"meal": meal, "usage": usage, "model": config.vision_model}


async def chat_assistant(
    *,
    message: str,
    history: list[dict[str, str]],
    context: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    config = load_config()
    client = _client(config)
    trimmed = (message or "").strip()
    if not trimmed:
        raise OpenAIServiceError("Message cannot be empty.", status_code=400)
    if len(trimmed) > MAX_MESSAGE_CHARS:
        raise OpenAIServiceError(f"Message too long (max {MAX_MESSAGE_CHARS} characters).", status_code=400)

    context = context or {}
    context_lines = [
        "Local day context (user-entered / logged on device):",
        f"- Calories today: {context.get('caloriesToday', 'unknown')}",
        f"- Protein today: {context.get('proteinToday', 'unknown')} g",
        f"- Water today: {context.get('waterMl', 'unknown')} ml",
        f"- Goals: {json.dumps(context.get('goals') or {}, ensure_ascii=True)[:400]}",
        f"- Conditions noted: {str(context.get('conditions') or 'none')[:300]}",
        f"- Foods to avoid: {str(context.get('avoidFoods') or 'none')[:200]}",
        f"- Latest weight: {context.get('latestWeightKg', 'unknown')}",
    ]
    if context.get("shareHealthInsights") is False:
        context_lines.append("- User privacy preference: minimize use of health conditions.")

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": NUTRITION_SYSTEM},
        {"role": "system", "content": "\n".join(context_lines)},
    ]
    clean_history = history[-MAX_HISTORY_MESSAGES:]
    for item in clean_history:
        role = item.get("role")
        content = str(item.get("content") or item.get("text") or "").strip()
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content[:MAX_MESSAGE_CHARS]})
    messages.append({"role": "user", "content": trimmed})

    content, usage = await _create_with_retry(
        client,
        model=config.chat_model,
        messages=messages,
        max_tokens=min(config.max_output_tokens, DEFAULT_CHAT_TOKENS),
        temperature=0.5,
    )
    if not content:
        raise OpenAIServiceError("Empty assistant reply.", status_code=502)
    return {"reply": content, "usage": usage, "model": config.chat_model}


async def generate_meal_plan(
    *,
    goals: dict[str, Any],
    conditions: str = "",
    avoid: str = "",
) -> dict[str, Any]:
    config = load_config()
    client = _client(config)
    prompt = f"""Create a practical one-day meal plan as JSON only:
{{
  "conditions": "short label",
  "avoid": "short label",
  "meals": [
    {{
      "slot": "breakfast"|"lunch"|"dinner"|"snack",
      "name": "dish name",
      "calories": number,
      "protein": number,
      "carbs": number,
      "fat": number,
      "fibre": number,
      "note": "optional tip",
      "ingredients": [{{"name": "item", "aisle": "Produce|Dairy|Protein|Pantry|Frozen|Other"}}]
    }}
  ]
}}

Include breakfast, lunch, dinner, and one snack.
Daily targets approximately: calories {goals.get('calories', 2000)}, protein {goals.get('protein', 100)}g, carbs {goals.get('carbs', 200)}g, fat {goals.get('fat', 65)}g, fibre {goals.get('fibre', 30)}g.
Conditions: {conditions[:300] or 'general wellness'}.
Avoid: {avoid[:300] or 'none'}.
Keep estimates approximate. No medical claims. No markdown."""

    content, usage = await _create_with_retry(
        client,
        model=config.chat_model,
        messages=[
            {"role": "system", "content": NUTRITION_SYSTEM},
            {"role": "user", "content": prompt},
        ],
        max_tokens=min(config.max_output_tokens, DEFAULT_PLAN_TOKENS),
        temperature=0.5,
        response_format={"type": "json_object"},
    )
    data = _extract_json(content)
    meals_in = data.get("meals") or []
    meals_out = []
    for idx, meal in enumerate(meals_in[:6]):
        if not isinstance(meal, dict):
            continue
        slot = str(meal.get("slot") or "lunch").lower()
        if slot not in {"breakfast", "lunch", "dinner", "snack"}:
            slot = "lunch"
        ingredients = []
        for ing in (meal.get("ingredients") or [])[:12]:
            if isinstance(ing, dict) and ing.get("name"):
                ingredients.append(
                    {
                        "name": str(ing.get("name"))[:80],
                        "aisle": str(ing.get("aisle") or "Other")[:40],
                    }
                )
            elif isinstance(ing, str) and ing.strip():
                ingredients.append({"name": ing.strip()[:80], "aisle": "Other"})
        meals_out.append(
            {
                "id": f"ai-{idx}",
                "slot": slot,
                "name": str(meal.get("name") or "Meal")[:80],
                "calories": round(max(0, float(meal.get("calories") or 0))),
                "protein": round(max(0, float(meal.get("protein") or 0)), 1),
                "carbs": round(max(0, float(meal.get("carbs") or 0)), 1),
                "fat": round(max(0, float(meal.get("fat") or 0)), 1),
                "fibre": round(max(0, float(meal.get("fibre") or meal.get("fiber") or 0)), 1),
                "note": str(meal.get("note") or "")[:200],
                "ingredients": ingredients,
            }
        )
    if len(meals_out) < 3:
        raise OpenAIServiceError("Meal plan response was incomplete.", status_code=502)
    return {
        "plan": {
            "id": "ai-plan",
            "conditions": str(data.get("conditions") or conditions or "general")[:120],
            "avoid": str(data.get("avoid") or avoid or "")[:120],
            "meals": meals_out,
        },
        "usage": usage,
        "model": config.chat_model,
    }


def validate_image_bytes(contents: bytes, content_type: str) -> str:
    if not contents:
        raise OpenAIServiceError("Empty image upload.", status_code=400)
    if len(contents) > MAX_IMAGE_BYTES:
        raise OpenAIServiceError("Image is too large. Please use a smaller photo.", status_code=400)
    allowed = {"image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp"}
    ct = (content_type or "").strip().lower()
    if ct not in allowed:
        raise OpenAIServiceError(
            "Image must be PNG, JPEG, GIF, or WebP. Other formats (e.g. HEIC) are not supported.",
            status_code=400,
        )
    return "image/jpeg" if ct == "image/jpg" else ct
