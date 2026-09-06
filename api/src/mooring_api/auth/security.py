"""Password hashing and JWT access tokens."""

from __future__ import annotations

import datetime as dt

import jwt
from passlib.context import CryptContext

from mooring_api.config import settings

_pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain: str) -> str:
    return _pwd.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return _pwd.verify(plain, hashed)


def create_access_token(subject: str) -> str:
    now = dt.datetime.now(dt.UTC)
    payload = {
        "sub": subject,
        "iat": now,
        "exp": now + dt.timedelta(minutes=settings.jwt_expires_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Raises `jwt.PyJWTError` on any problem (expired, bad signature, ...)."""
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
