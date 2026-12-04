from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterBody(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    confirm_password: str = Field(min_length=6, max_length=72)


class LoginBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class GoogleBody(BaseModel):
    id_token: str = Field(min_length=20)


class UserPublic(BaseModel):
    id: str
    full_name: str
    email: str
    auth_providers: List[str] = []
    profile_picture: Optional[str] = None


class UpdateProfileBody(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    profile_picture: Optional[str] = Field(default=None, max_length=700_000)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic
