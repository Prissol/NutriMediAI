"""User helpers — MongoDB when available, otherwise local SQLite."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

from db.mongo import get_users_collection, mongo_ready

from .schemas import UserPublic

_SQLITE_PATH = Path(__file__).resolve().parent.parent / "data" / "nutrimedai.db"


def utc_now() -> datetime:
    return datetime.utcnow()


def normalize_email(email: str) -> str:
    return email.strip().lower()


def public_user(doc: Dict[str, Any]) -> UserPublic:
    return UserPublic(
        id=str(doc.get("_id")),
        full_name=str(doc.get("full_name") or ""),
        email=str(doc.get("email") or ""),
        auth_providers=list(doc.get("auth_providers") or []),
        profile_picture=doc.get("profile_picture"),
    )


def _sqlite_connect() -> sqlite3.Connection:
    _SQLITE_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(_SQLITE_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT,
            full_name TEXT DEFAULT '',
            auth_providers TEXT DEFAULT '["email"]',
            profile_picture TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    # migrate older SQLite schemas
    cols = {r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
    for col, ddl in (
        ("full_name", "ALTER TABLE users ADD COLUMN full_name TEXT DEFAULT ''"),
        ("auth_providers", "ALTER TABLE users ADD COLUMN auth_providers TEXT DEFAULT '[\"email\"]'"),
        ("profile_picture", "ALTER TABLE users ADD COLUMN profile_picture TEXT"),
        ("updated_at", "ALTER TABLE users ADD COLUMN updated_at TEXT DEFAULT ''"),
    ):
        if col not in cols:
            try:
                conn.execute(ddl)
            except sqlite3.OperationalError:
                pass
    conn.commit()
    return conn


def _row_to_doc(row: sqlite3.Row) -> Dict[str, Any]:
    import json

    providers_raw = row["auth_providers"] if "auth_providers" in row.keys() else '["email"]'
    try:
        providers = json.loads(providers_raw or '["email"]')
    except Exception:
        providers = ["email"]
    return {
        "_id": row["id"],
        "full_name": row["full_name"] if "full_name" in row.keys() else "",
        "email": row["email"],
        "password_hash": row["password_hash"],
        "auth_providers": providers,
        "profile_picture": row["profile_picture"] if "profile_picture" in row.keys() else None,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"] if "updated_at" in row.keys() else row["created_at"],
    }


def find_by_email(email: str) -> Optional[Dict[str, Any]]:
    email_n = normalize_email(email)
    if mongo_ready():
        return get_users_collection().find_one({"email": email_n})
    with _sqlite_connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email_n,)).fetchone()
        return _row_to_doc(row) if row else None


def find_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    if mongo_ready():
        return get_users_collection().find_one({"_id": user_id})
    with _sqlite_connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return _row_to_doc(row) if row else None


def create_email_user(*, full_name: str, email: str, password_hash: str) -> Dict[str, Any]:
    now = utc_now()
    doc = {
        "_id": str(uuid4()),
        "full_name": full_name.strip(),
        "email": normalize_email(email),
        "password_hash": password_hash,
        "auth_providers": ["email"],
        "profile_picture": None,
        "created_at": now,
        "updated_at": now,
    }
    if mongo_ready():
        get_users_collection().insert_one(doc)
        return doc

    import json

    with _sqlite_connect() as conn:
        conn.execute(
            """
            INSERT INTO users (id, email, password_hash, full_name, auth_providers, profile_picture, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc["_id"],
                doc["email"],
                password_hash,
                doc["full_name"],
                json.dumps(doc["auth_providers"]),
                None,
                now.isoformat(),
                now.isoformat(),
            ),
        )
        conn.commit()
    return doc


def create_google_user(*, full_name: str, email: str, picture: Optional[str]) -> Dict[str, Any]:
    now = utc_now()
    doc = {
        "_id": str(uuid4()),
        "full_name": (full_name or email.split("@")[0]).strip(),
        "email": normalize_email(email),
        "password_hash": None,
        "auth_providers": ["google"],
        "profile_picture": picture,
        "created_at": now,
        "updated_at": now,
    }
    if mongo_ready():
        get_users_collection().insert_one(doc)
        return doc

    import json

    with _sqlite_connect() as conn:
        conn.execute(
            """
            INSERT INTO users (id, email, password_hash, full_name, auth_providers, profile_picture, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc["_id"],
                doc["email"],
                None,
                doc["full_name"],
                json.dumps(doc["auth_providers"]),
                picture,
                now.isoformat(),
                now.isoformat(),
            ),
        )
        conn.commit()
    return doc


def update_profile(
    user_id: str,
    *,
    full_name: Optional[str] = None,
    profile_picture: Optional[str] = None,
    clear_picture: bool = False,
) -> Optional[Dict[str, Any]]:
    doc = find_by_id(user_id)
    if not doc:
        return None

    updates: Dict[str, Any] = {"updated_at": utc_now()}
    if full_name is not None:
        name = full_name.strip()
        if name:
            updates["full_name"] = name
    if clear_picture:
        updates["profile_picture"] = None
    elif profile_picture is not None:
        pic = profile_picture.strip()
        if pic:
            if not (pic.startswith("data:image/") or pic.startswith("https://") or pic.startswith("http://")):
                raise ValueError("profile_picture must be an image data URL or http(s) URL")
            updates["profile_picture"] = pic

    if len(updates) == 1:
        return doc

    if mongo_ready():
        get_users_collection().update_one({"_id": user_id}, {"$set": updates})
        doc.update(updates)
        return doc

    with _sqlite_connect() as conn:
        sets = []
        vals: List[Any] = []
        if "full_name" in updates:
            sets.append("full_name = ?")
            vals.append(updates["full_name"])
        if "profile_picture" in updates:
            sets.append("profile_picture = ?")
            vals.append(updates["profile_picture"])
        sets.append("updated_at = ?")
        vals.append(updates["updated_at"].isoformat() if hasattr(updates["updated_at"], "isoformat") else str(updates["updated_at"]))
        vals.append(user_id)
        conn.execute(f"UPDATE users SET {', '.join(sets)} WHERE id = ?", vals)
        conn.commit()
    doc.update(updates)
    return doc


def link_google_provider(doc: Dict[str, Any], *, full_name: str, picture: Optional[str]) -> Dict[str, Any]:
    providers: List[str] = list(doc.get("auth_providers") or [])
    if "google" not in providers:
        providers.append("google")
    updates: Dict[str, Any] = {
        "auth_providers": providers,
        "updated_at": utc_now(),
    }
    if picture and not doc.get("profile_picture"):
        updates["profile_picture"] = picture
    if full_name and not (doc.get("full_name") or "").strip():
        updates["full_name"] = full_name.strip()

    if mongo_ready():
        get_users_collection().update_one({"_id": doc["_id"]}, {"$set": updates})
        doc.update(updates)
        return doc

    import json

    with _sqlite_connect() as conn:
        conn.execute(
            """
            UPDATE users
            SET auth_providers = ?, profile_picture = COALESCE(?, profile_picture),
                full_name = CASE WHEN full_name IS NULL OR full_name = '' THEN ? ELSE full_name END,
                updated_at = ?
            WHERE id = ?
            """,
            (
                json.dumps(providers),
                picture,
                full_name.strip(),
                utc_now().isoformat(),
                doc["_id"],
            ),
        )
        conn.commit()
    doc.update(updates)
    return doc
