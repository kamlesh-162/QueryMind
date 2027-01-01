"""Lightweight Supabase Auth token verifier for FastAPI (zero extra dependencies)."""

import json
import os
import threading
import time
from typing import Dict, Optional
from urllib import error, request

from dotenv import load_dotenv
from fastapi import Header, HTTPException

load_dotenv()


def _supabase_url() -> str:
    return (os.getenv("SUPABASE_URL") or "").strip().rstrip("/")


def _supabase_anon_key() -> str:
    return (os.getenv("SUPABASE_ANON_KEY") or "").strip()


# Small in-memory cache: access_token -> (expires_at_epoch, user_dict)
_TOKEN_CACHE: Dict[str, tuple[float, dict]] = {}
_CACHE_LOCK = threading.Lock()
_CACHE_TTL_SECONDS = 60


def is_auth_enabled() -> bool:
    """Auth is enforced once SUPABASE_URL and SUPABASE_ANON_KEY are configured."""
    return bool(_supabase_url() and _supabase_anon_key())


def _verify_with_supabase(token: str) -> dict:
    now = time.time()
    with _CACHE_LOCK:
        cached = _TOKEN_CACHE.get(token)
        if cached and cached[0] > now:
            return cached[1]

    req = request.Request(
        f"{_supabase_url()}/auth/v1/user",
        headers={
            "Authorization": f"Bearer {token}",
            "apikey": _supabase_anon_key(),
        },
        method="GET",
    )
    try:
        with request.urlopen(req, timeout=8) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except error.HTTPError:
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.")
    except Exception:
        raise HTTPException(status_code=503, detail="Could not reach authentication service.")

    user_id = payload.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid user session.")

    user = {
        "id": user_id,
        "email": payload.get("email") or "",
    }
    with _CACHE_LOCK:
        if len(_TOKEN_CACHE) > 500:
            _TOKEN_CACHE.clear()
        _TOKEN_CACHE[token] = (now + _CACHE_TTL_SECONDS, user)
    return user


def get_current_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    """FastAPI dependency returning the signed-in user dict, or None if auth is disabled."""
    if not is_auth_enabled():
        return None
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    token = authorization[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    return _verify_with_supabase(token)
