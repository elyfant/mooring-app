"""Small shared helpers."""

from __future__ import annotations

import datetime as _dt


def utcnow() -> _dt.datetime:
    """Timezone-aware current UTC time."""
    return _dt.datetime.now(_dt.UTC)
