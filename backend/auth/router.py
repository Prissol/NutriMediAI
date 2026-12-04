"""Auth routes: register, login, Google, me."""

from __future__ import annotations

import logging
import os
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
import sqlite3

from pymongo.errors import DuplicateKeyError

from . import users as user_store
from .schemas import AuthResponse, GoogleBody, LoginBody, RegisterBody, UpdateProfileBody, UserPublic
from .security import create_access_token, decode_token, hash_password, verify_password

logger = logging.getLogger("uvicorn.error")
security = HTTPBearer(auto_error=False)

router = APIRouter(tags=["auth"])


def _google_client_id() -> str:
    return (os.environ.get("GOOGLE_CLIENT_ID") or "").strip()


def get_current_user_id(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> Optional[str]:
    if not credentials:
        return None
    payload = decode_token(credentials.credentials)
    if not payload:
        return None
    return payload.get("sub")


def require_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> str:
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(credentials.credentials)
    if not payload or not payload.get("sub"):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return str(payload["sub"])


def _token_response(doc: dict) -> AuthResponse:
    user = user_store.public_user(doc)
    token = create_access_token(user.id, extra={"email": user.email})
    return AuthResponse(access_token=token, user=user)


@router.post("/auth/register", response_model=AuthResponse)
@router.post("/api/auth/register", response_model=AuthResponse, include_in_schema=False)
def register(body: RegisterBody):
    full_name = body.full_name.strip()
    email = user_store.normalize_email(str(body.email))
    if not full_name:
        raise HTTPException(status_code=400, detail="Full name is required")
    if body.password != body.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    if user_store.find_by_email(email):
        raise HTTPException(status_code=400, detail="Email already registered")
    try:
        doc = user_store.create_email_user(
            full_name=full_name,
            email=email,
            password_hash=hash_password(body.password),
        )
    except (DuplicateKeyError, sqlite3.IntegrityError):
        raise HTTPException(status_code=400, detail="Email already registered")
    return _token_response(doc)


@router.post("/auth/login", response_model=AuthResponse)
@router.post("/api/auth/login", response_model=AuthResponse, include_in_schema=False)
def login(body: LoginBody):
    email = user_store.normalize_email(str(body.email))
    doc = user_store.find_by_email(email)
    if not doc or not verify_password(body.password, doc.get("password_hash")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return _token_response(doc)


@router.post("/auth/google", response_model=AuthResponse)
@router.post("/api/auth/google", response_model=AuthResponse, include_in_schema=False)
def google_login(body: GoogleBody):
    client_id = _google_client_id()
    if not client_id:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured (GOOGLE_CLIENT_ID missing).",
        )
    try:
        info = google_id_token.verify_oauth2_token(
            body.id_token,
            google_requests.Request(),
            client_id,
        )
    except Exception as exc:
        logger.warning("Google token verify failed: %s", exc)
        raise HTTPException(status_code=401, detail="Invalid Google ID token") from exc

    email = user_store.normalize_email(str(info.get("email") or ""))
    if not email:
        raise HTTPException(status_code=400, detail="Google account has no email")
    if not info.get("email_verified", True):
        raise HTTPException(status_code=400, detail="Google email is not verified")

    full_name = str(info.get("name") or email.split("@")[0])
    picture = info.get("picture")

    doc = user_store.find_by_email(email)
    if doc:
        doc = user_store.link_google_provider(doc, full_name=full_name, picture=picture)
    else:
        try:
            doc = user_store.create_google_user(full_name=full_name, email=email, picture=picture)
        except DuplicateKeyError:
            doc = user_store.find_by_email(email)
            if not doc:
                raise HTTPException(status_code=500, detail="Could not create Google user")
            doc = user_store.link_google_provider(doc, full_name=full_name, picture=picture)
    return _token_response(doc)


@router.get("/auth/me", response_model=UserPublic)
@router.get("/api/auth/me", response_model=UserPublic, include_in_schema=False)
def auth_me(user_id: str = Depends(require_user)):
    doc = user_store.find_by_id(user_id)
    if not doc:
        raise HTTPException(status_code=401, detail="User not found")
    return user_store.public_user(doc)


@router.patch("/auth/profile", response_model=UserPublic)
@router.patch("/api/auth/profile", response_model=UserPublic, include_in_schema=False)
@router.post("/auth/profile", response_model=UserPublic)
@router.post("/api/auth/profile", response_model=UserPublic, include_in_schema=False)
def update_profile(body: UpdateProfileBody, user_id: str = Depends(require_user)):
    if body.full_name is None and body.profile_picture is None:
        raise HTTPException(status_code=400, detail="Nothing to update")
    clear_picture = body.profile_picture is not None and body.profile_picture.strip() == ""
    try:
        doc = user_store.update_profile(
            user_id,
            full_name=body.full_name,
            profile_picture=None if clear_picture else body.profile_picture,
            clear_picture=clear_picture,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not doc:
        raise HTTPException(status_code=401, detail="User not found")
    return user_store.public_user(doc)
