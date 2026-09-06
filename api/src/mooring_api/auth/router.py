"""Auth endpoints: self-service registration with email verification.

Flow (see docs/architecture.md §6.1):
  register -> 202 (verification email)  ->  verify  ->  login

`resend-verification`, `forgot` and `reset` are stubbed — build phase 7.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from mooring_api.config import settings
from mooring_api.db import get_db
from mooring_api.db.models import User, UserToken
from mooring_api.ratelimit import limiter
from mooring_api.util import utcnow

from .dependencies import require_user
from .email import send_already_registered_email, send_verification_email
from .schemas import ForgotIn, LoginIn, RegisterIn, ResendIn, ResetIn, TokenOut, UserOut
from .security import create_access_token, hash_password, verify_password
from .tokens import generate_token, hash_token

router = APIRouter()


@router.post("/register", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("5/hour")
async def register(request: Request, body: RegisterIn, db: Session = Depends(get_db)) -> dict:
    email = body.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == email))

    if existing is None:
        user = User(
            email=email,
            password_hash=hash_password(body.password),
            display_name=body.display_name,
            status="pending",
        )
        db.add(user)
        db.flush()
        raw, token_hash = generate_token()
        db.add(
            UserToken(
                user_id=user.id,
                purpose="email_verify",
                token_hash=token_hash,
                expires_at=utcnow() + dt.timedelta(hours=settings.email_verify_ttl_hours),
            )
        )
        db.commit()
        await send_verification_email(email, raw)
    else:
        # Don't leak account existence — same response either way.
        await send_already_registered_email(email)

    return {"status": "verification_email_sent"}


@router.get("/verify", status_code=status.HTTP_204_NO_CONTENT)
def verify(token: str, db: Session = Depends(get_db)) -> Response:
    tok = db.scalar(
        select(UserToken).where(
            UserToken.token_hash == hash_token(token),
            UserToken.purpose == "email_verify",
        )
    )
    if tok is None or tok.consumed_at is not None or tok.expires_at < utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "invalid or expired token")

    tok.consumed_at = utcnow()
    user = db.get(User, tok.user_id)
    if user is not None and user.status == "pending":
        user.status = "active"
        user.email_verified_at = utcnow()
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/login")
@limiter.limit("10/15minutes")
def login(request: Request, body: LoginIn, db: Session = Depends(get_db)) -> TokenOut:
    user = db.scalar(select(User).where(User.email == body.email.lower().strip()))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid credentials")
    if user.status == "disabled":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "account disabled")
    # A 'pending' account CAN log in — the UI shows a "verify your email" banner;
    # write endpoints stay 403 until verified (see require_verified).
    return TokenOut(token=create_access_token(str(user.id)))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(require_user)) -> User:
    return user


# --- build phase 7 --------------------------------------------------------- #


@router.post("/resend-verification", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("3/hour")
async def resend_verification(request: Request, body: ResendIn) -> dict:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "build phase 7 — architecture.md §6.1")


@router.post("/forgot", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("3/hour")
async def forgot_password(request: Request, body: ForgotIn) -> dict:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "build phase 7 — architecture.md §6.1")


@router.post("/reset", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(body: ResetIn) -> Response:
    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "build phase 7 — architecture.md §6.1")
