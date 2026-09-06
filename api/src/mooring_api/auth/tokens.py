"""Opaque single-use tokens for email verification and password reset.

The raw token goes in the email; only its SHA-256 hash is stored in
`user_tokens.token_hash`.
"""

from __future__ import annotations

import hashlib
import secrets


def generate_token() -> tuple[str, str]:
    """Return `(raw, token_hash)`."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_token(raw)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()
