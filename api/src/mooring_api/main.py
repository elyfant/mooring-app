"""FastAPI application factory."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from mooring_api import __version__
from mooring_api.auth.router import router as auth_router
from mooring_api.config import settings
from mooring_api.ratelimit import limiter
from mooring_api.routers import analyse, components, health, moorings


def create_app() -> FastAPI:
    app = FastAPI(title="Mooring Designer API", version=__version__)

    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    app.add_middleware(SlowAPIMiddleware)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(auth_router, prefix="/v1/auth")
    app.include_router(components.router, prefix="/v1")
    app.include_router(analyse.router, prefix="/v1")
    app.include_router(moorings.router, prefix="/v1")

    return app


app = create_app()
