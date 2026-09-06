"""Auth flow — needs a Postgres (see conftest); skips cleanly without one."""

from __future__ import annotations

import re

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from mooring_api.db.models import User

PW = "correct horse battery"
NEW_PW = "Tr0ub4dor & more"


def _token(html: str) -> str:
    m = re.search(r"token=([A-Za-z0-9_-]+)", html)
    assert m, f"no token link in email: {html}"
    return m.group(1)


def _register(client: TestClient, email: str, password: str = PW) -> None:
    r = client.post(
        "/v1/auth/register",
        json={"email": email, "password": password, "display_name": "Test"},
    )
    assert r.status_code == 202


def test_register_verify_login_me(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    _register(db_client, "alice@example.org")
    assert len(outbox) == 1
    assert "verify" in outbox[0]["subject"].lower()

    r = db_client.get("/v1/auth/verify", params={"token": _token(outbox[0]["html"])})
    assert r.status_code == 204

    r = db_client.post(
        "/v1/auth/login", json={"email": "alice@example.org", "password": PW}
    )
    assert r.status_code == 200
    token = r.json()["token"]

    r = db_client.get("/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    me = r.json()
    assert me["email"] == "alice@example.org"
    assert me["status"] == "active"
    assert me["email_verified_at"] is not None


def test_register_is_case_insensitive_and_does_not_leak(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    _register(db_client, "Bob@Example.org")
    _register(db_client, "bob@example.org")  # same account, different case

    assert db.scalar(select(func.count()).select_from(User)) == 1
    assert len(outbox) == 2
    assert "already" in outbox[1]["subject"].lower()


def test_verify_rejects_bad_token(db_client: TestClient, db: Session) -> None:
    r = db_client.get("/v1/auth/verify", params={"token": "nope"})
    assert r.status_code == 400


def test_login_wrong_password(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    _register(db_client, "carol@example.org")
    r = db_client.post(
        "/v1/auth/login", json={"email": "carol@example.org", "password": "wrong-one"}
    )
    assert r.status_code == 401


def test_pending_account_can_login_but_not_write(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    _register(db_client, "dave@example.org")  # not verified
    r = db_client.post(
        "/v1/auth/login", json={"email": "dave@example.org", "password": PW}
    )
    assert r.status_code == 200
    token = r.json()["token"]

    # require_verified runs before the 501 stub -> 403
    r = db_client.post(
        "/v1/components", headers={"Authorization": f"Bearer {token}"}
    )
    assert r.status_code == 403
    assert r.json()["detail"] == "EMAIL_NOT_VERIFIED"


def test_resend_invalidates_the_previous_token(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    _register(db_client, "erin@example.org")
    first = _token(outbox[0]["html"])

    r = db_client.post(
        "/v1/auth/resend-verification", json={"email": "erin@example.org"}
    )
    assert r.status_code == 202
    second = _token(outbox[1]["html"])
    assert first != second

    assert (
        db_client.get("/v1/auth/verify", params={"token": first}).status_code == 400
    )
    assert (
        db_client.get("/v1/auth/verify", params={"token": second}).status_code == 204
    )


def test_forgot_then_reset(
    db_client: TestClient, db: Session, outbox: list[dict]
) -> None:
    _register(db_client, "frank@example.org")
    db_client.get("/v1/auth/verify", params={"token": _token(outbox[0]["html"])})

    r = db_client.post("/v1/auth/forgot", json={"email": "frank@example.org"})
    assert r.status_code == 202
    assert "reset" in outbox[1]["subject"].lower()

    r = db_client.post(
        "/v1/auth/reset",
        json={"token": _token(outbox[1]["html"]), "new_password": NEW_PW},
    )
    assert r.status_code == 204

    assert (
        db_client.post(
            "/v1/auth/login", json={"email": "frank@example.org", "password": PW}
        ).status_code
        == 401
    )
    assert (
        db_client.post(
            "/v1/auth/login",
            json={"email": "frank@example.org", "password": NEW_PW},
        ).status_code
        == 200
    )


def test_forgot_unknown_email_is_still_202(db_client: TestClient, db: Session) -> None:
    r = db_client.post("/v1/auth/forgot", json={"email": "nobody@example.org"})
    assert r.status_code == 202


def test_reset_rejects_bad_token(db_client: TestClient, db: Session) -> None:
    r = db_client.post(
        "/v1/auth/reset", json={"token": "nope", "new_password": NEW_PW}
    )
    assert r.status_code == 400
