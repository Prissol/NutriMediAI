"""MongoDB Atlas connection for NutriMedAI."""

from __future__ import annotations

import logging
import os
from typing import Any, Optional

from pymongo import ASCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.database import Database
from pymongo.errors import PyMongoError

logger = logging.getLogger("uvicorn.error")

_client: Optional[MongoClient] = None
_db: Optional[Database] = None
_mongo_ready = False


def _uri() -> str:
    return (os.environ.get("MONGODB_URI") or "").strip()


def _db_name() -> str:
    return (os.environ.get("DATABASE_NAME") or "nutrimed_db").strip() or "nutrimed_db"


def is_placeholder_uri(uri: str) -> bool:
    u = (uri or "").lower()
    if not u:
        return True
    markers = (
        "user:password@",
        "@cluster.mongodb.net",
        "your-mongodb",
        "changeme",
        "example.com/?retrywrites",
    )
    return any(m in u for m in markers)


def mongo_ready() -> bool:
    return _mongo_ready and _db is not None


def init_mongo() -> Optional[Database]:
    """
    Connect + ping when a real Atlas URI is set.
    Placeholder / missing URI → skip (auth falls back to local SQLite) so the API still boots.
    """
    global _client, _db, _mongo_ready
    uri = _uri()
    if is_placeholder_uri(uri):
        _mongo_ready = False
        _db = None
        logger.warning(
            "MONGODB_URI missing or still a placeholder — using local SQLite for auth. "
            "Paste your real Atlas connection string in backend/.env to enable MongoDB."
        )
        print(
            "WARNING: MONGODB_URI not set (placeholder). Auth uses local SQLite until you paste Atlas URI."
        )
        return None

    try:
        _client = MongoClient(
            uri,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
        )
        _client.admin.command("ping")
        _db = _client[_db_name()]
        _ensure_indexes(_db)
        _mongo_ready = True
        logger.info("MongoDB connected: db=%s", _db_name())
        print(f"MongoDB connected: db={_db_name()}")
        return _db
    except Exception as exc:
        _mongo_ready = False
        _db = None
        if _client is not None:
            try:
                _client.close()
            except Exception:
                pass
            _client = None
        logger.exception("MongoDB connection failed — falling back to SQLite auth")
        print(f"WARNING: MongoDB connection failed ({exc}). Auth uses local SQLite for now.")
        return None


def _ensure_indexes(db: Database) -> None:
    users = db["users"]
    users.create_index([("email", ASCENDING)], unique=True, name="uniq_email")
    db["user_profiles"].create_index([("user_id", ASCENDING)], unique=True, name="uniq_user_id")
    db["food_scans"].create_index([("user_id", ASCENDING), ("created_at", ASCENDING)], name="user_created")
    db["chat_history"].create_index([("user_id", ASCENDING), ("created_at", ASCENDING)], name="user_created")


def close_mongo() -> None:
    global _client, _db, _mongo_ready
    if _client is not None:
        _client.close()
        logger.info("MongoDB connection closed")
        print("MongoDB connection closed")
    _client = None
    _db = None
    _mongo_ready = False


def get_db() -> Database:
    if _db is None:
        raise RuntimeError("MongoDB is not initialized")
    return _db


def get_users_collection() -> Collection[Any]:
    return get_db()["users"]
