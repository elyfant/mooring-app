"""Shared slowapi limiter.

Storage is in-memory by default (fine for single-process local dev). Set
`RATELIMIT_STORAGE_URI` to the Redis URL in production so limits are shared
across Uvicorn workers. Numbers are first guesses — see docs/architecture.md §6.3.
"""

from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

from mooring_api.config import settings

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=settings.ratelimit_storage_uri,
    default_limits=[],
)
