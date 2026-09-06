"""Outbound email. In dev this hits MailHog (see docker-compose.yml)."""

from __future__ import annotations

import logging
from email.message import EmailMessage

import aiosmtplib

from mooring_api.config import settings

log = logging.getLogger("mooring_api.email")


async def send_mail(to: str, subject: str, html: str) -> None:
    """Send one email. A delivery failure is logged, not raised — the caller has
    already committed the token, and the user can trigger a resend. (Move to a
    retrying background queue if volume ever makes this matter — architecture
    §6.2.)"""
    msg = EmailMessage()
    msg["From"] = settings.mail_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content("This message requires an HTML-capable email client.")
    msg.add_alternative(html, subtype="html")

    try:
        await aiosmtplib.send(
            msg,
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_user or None,
            password=settings.smtp_password or None,
            start_tls=settings.smtp_starttls,
        )
    except (aiosmtplib.SMTPException, OSError):
        log.warning("could not send %r email to %s", subject, to, exc_info=True)


async def send_verification_email(to: str, raw_token: str) -> None:
    link = f"{settings.app_base_url}/verify?token={raw_token}"
    await send_mail(
        to,
        "Verify your Mooring Designer account",
        f"<p>Welcome to Mooring Designer.</p>"
        f'<p><a href="{link}">Verify your email address</a> '
        f"(link valid for {settings.email_verify_ttl_hours} hours).</p>",
    )


async def send_already_registered_email(to: str) -> None:
    await send_mail(
        to,
        "You already have a Mooring Designer account",
        f'<p>Someone tried to register with this address. You already have an '
        f'account — <a href="{settings.app_base_url}/login">sign in</a>, or use '
        f'<a href="{settings.app_base_url}/forgot">reset your password</a> if '
        f"you have forgotten it.</p>",
    )


async def send_password_reset_email(to: str, raw_token: str) -> None:
    link = f"{settings.app_base_url}/reset?token={raw_token}"
    await send_mail(
        to,
        "Reset your Mooring Designer password",
        f'<p><a href="{link}">Reset your password</a> '
        f"(link valid for {settings.password_reset_ttl_hours} hour(s)). "
        f"If you did not request this, ignore this email.</p>",
    )
