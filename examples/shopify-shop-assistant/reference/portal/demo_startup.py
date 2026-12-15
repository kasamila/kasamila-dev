"""Bind short-lived voice admission to the authorized avatar clock."""
from datetime import datetime
import json
import time

from pydantic import Field
from sqlalchemy import select

from ...core.encryption import open_json, seal_json
from ...core.errors import ApiError
from ...core.rate_limit import InMemoryRateLimiter
from ..identity.models import utcnow
from ..runtime.models import RuntimeSession
from .demo_config import StrictModel

limiter = InMemoryRateLimiter()


class VoiceAdmission(StrictModel):
    preparation: str = Field(min_length=1, max_length=4096)


def prepare_voice(ticket, purpose, runtime=None):
    # Cannot open a socket. Give the SDK time to prepare, including a bounded
    # window to exchange the ready acknowledgment for the one-use voice ticket.
    clock = (runtime or {}).get("v8_clock")
    until = (datetime.fromisoformat(clock["prepare_until"].replace("Z", "+00:00")).timestamp() + 60
             if clock else time.time() + 240)
    return seal_json({**ticket, "expires": until}, purpose + "-preparation")


def speech_deadline(runtime):
    if not json.loads(getattr(runtime, "runtime_contract_json", None) or "{}").get("v8_clock"):
        return None
    if not runtime.started_at:
        raise ValueError("Wait for the speech model")
    return runtime.expires_at


def remaining(deadline, limit):
    if deadline is None:
        return limit
    return max(0, min(limit, (deadline - utcnow()).total_seconds()))


def activate_voice(request, payload, db, purpose, origin):
    try:
        ticket = open_json(payload.preparation, purpose + "-preparation")
        if (ticket["expires"] <= time.time() or ticket["origin"] != origin
                or ticket["ip"] != request.client.host):
            raise ValueError("Invalid preparation")
        runtime = db.scalar(select(RuntimeSession).where(RuntimeSession.session_id == ticket["runtime_session"]))
        if (not runtime or runtime.status != "active" or runtime.expires_at <= utcnow()
                or runtime.origin != origin):
            raise ValueError("Runtime ended")
        deadline = speech_deadline(runtime)
        if not limiter.check(purpose + ":" + ticket["nonce"], 4, 300).allowed:
            raise ValueError("Admission limit")
        # Preserve the nonce: activation cannot bypass the socket's replay guard.
        ticket["expires"] = min(ticket["expires"], time.time() + remaining(deadline, 60))
        return {"ticket": seal_json(ticket, purpose)}
    except Exception as error:
        raise ApiError(403, "demo_connection_failed", "Restart the demo session") from error
