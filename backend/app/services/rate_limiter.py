from __future__ import annotations

import hashlib
import threading
import time
from collections import defaultdict
from dataclasses import dataclass
from typing import Dict, Optional, Tuple

import httpx

from app.core.config import settings


@dataclass
class RateLimitExceededError(Exception):
    code: str
    message: str
    retry_after_seconds: int
    limit: int
    remaining: int
    reset_epoch: int


def _pseudonym(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


class LayeredRateLimiter:
    """Thread-safe atomic rate limiter, token budget manager, and concurrency lease tracker.
    Uses PostgreSQL `consume_rate_limit` RPC when Supabase is configured,
    or Redis when REDIS_URL is configured; falls back to an atomic in-memory limiter
    for single-process local development.
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._windows: Dict[str, Tuple[int, float]] = {}
        self._token_budgets: Dict[str, Tuple[int, float]] = {}
        self._user_conc: Dict[str, int] = defaultdict(int)
        self._case_leases: Dict[str, float] = {}
        self._global_conc: int = 0

    def reset_for_tests(self) -> None:
        with self._lock:
            self._windows.clear()
            self._token_budgets.clear()
            self._user_conc.clear()
            self._case_leases.clear()
            self._global_conc = 0

    def _consume_postgres(self, key: str, limit: int, window_seconds: int) -> Optional[Tuple[bool, int, int]]:
        if not (settings.SUPABASE_URL and settings.SUPABASE_SECRET_KEY):
            return None
        try:
            with httpx.Client(timeout=3.0) as client:
                r = client.post(
                    f"{settings.SUPABASE_URL}/rest/v1/rpc/consume_rate_limit",
                    headers={
                        "apikey": settings.SUPABASE_SECRET_KEY,
                        "Authorization": f"Bearer {settings.SUPABASE_SECRET_KEY}",
                        "Content-Type": "application/json",
                    },
                    json={"p_bucket_key": key, "p_limit": limit, "p_window_seconds": window_seconds},
                )
                if r.status_code == 200:
                    rows = r.json()
                    if rows and isinstance(rows, list):
                        row = rows[0]
                        return bool(row["allowed"]), int(row["current_count"]), int(row["retry_after_seconds"])
        except Exception:
            return None
        return None

    def _consume_memory(self, key: str, limit: int, window_seconds: int) -> Tuple[bool, int, int]:
        now = time.time()
        with self._lock:
            count, reset_at = self._windows.get(key, (0, now + window_seconds))
            if now >= reset_at:
                count = 0
                reset_at = now + window_seconds
            count += 1
            self._windows[key] = (count, reset_at)
            retry_after = max(1, int(reset_at - now))
            return count <= limit, count, retry_after

    def check_and_consume(self, key: str, limit: int, window_seconds: int, label: str = "Rate limit") -> Tuple[int, int]:
        pg = self._consume_postgres(key, limit, window_seconds)
        if pg is not None:
            allowed, count, retry_after = pg
        else:
            allowed, count, retry_after = self._consume_memory(key, limit, window_seconds)

        reset_epoch = int(time.time()) + retry_after
        remaining = max(0, limit - count)
        if not allowed:
            raise RateLimitExceededError(
                code="RATE_LIMIT_EXCEEDED",
                message="You have reached the current request limit. Please try again later.",
                retry_after_seconds=retry_after,
                limit=limit,
                remaining=0,
                reset_epoch=reset_epoch,
            )
        return remaining, reset_epoch

    def reserve_tokens(self, actor_key: str, estimated_tokens: int) -> int:
        """Atomically reserve estimated tokens against the user's daily budget."""
        budget = settings.GEMINI_USER_DAILY_TOKEN_BUDGET
        now = time.time()
        with self._lock:
            used, reset_at = self._token_budgets.get(actor_key, (0, now + 86400))
            if now >= reset_at:
                used = 0
                reset_at = now + 86400
            if used + estimated_tokens > budget:
                raise RateLimitExceededError(
                    code="RATE_LIMIT_EXCEEDED",
                    message="Daily AI token budget reached. Your documents and saved audit results are preserved.",
                    retry_after_seconds=max(1, int(reset_at - now)),
                    limit=budget,
                    remaining=max(0, budget - used),
                    reset_epoch=int(reset_at),
                )
            self._token_budgets[actor_key] = (used + estimated_tokens, reset_at)
            return estimated_tokens

    def settle_tokens(self, actor_key: str, reserved: int, actual_tokens: int) -> None:
        """Refund unused token reservation or record actual usage atomically."""
        with self._lock:
            used, reset_at = self._token_budgets.get(actor_key, (0, time.time() + 86400))
            adjusted = max(0, used - reserved + actual_tokens)
            self._token_budgets[actor_key] = (adjusted, reset_at)

    def acquire_audit_lease(self, actor_key: str, case_id: str, ttl_seconds: int = 180) -> None:
        """Prevent duplicate concurrent audit runs on the same case or exceeding user/global concurrency."""
        now = time.time()
        with self._lock:
            # Clean expired leases
            expired = [cid for cid, exp in self._case_leases.items() if now > exp]
            for cid in expired:
                del self._case_leases[cid]

            if case_id in self._case_leases:
                raise RateLimitExceededError(
                    code="AUDIT_ALREADY_RUNNING",
                    message="An audit is already in progress for this case. Please wait for it to finish.",
                    retry_after_seconds=10,
                    limit=settings.GEMINI_MAX_CONCURRENT_PER_CASE,
                    remaining=0,
                    reset_epoch=int(now) + 10,
                )
            if self._user_conc[actor_key] >= settings.GEMINI_MAX_CONCURRENT_PER_USER:
                raise RateLimitExceededError(
                    code="RATE_LIMIT_EXCEEDED",
                    message="Too many concurrent audits active for your session. Please wait for one to finish.",
                    retry_after_seconds=15,
                    limit=settings.GEMINI_MAX_CONCURRENT_PER_USER,
                    remaining=0,
                    reset_epoch=int(now) + 15,
                )
            if self._global_conc >= settings.GEMINI_MAX_CONCURRENT_GLOBAL:
                raise RateLimitExceededError(
                    code="RATE_LIMIT_EXCEEDED",
                    message="System AI capacity is currently busy. Please retry shortly.",
                    retry_after_seconds=15,
                    limit=settings.GEMINI_MAX_CONCURRENT_GLOBAL,
                    remaining=0,
                    reset_epoch=int(now) + 15,
                )

            self._case_leases[case_id] = now + ttl_seconds
            self._user_conc[actor_key] += 1
            self._global_conc += 1

    def release_audit_lease(self, actor_key: str, case_id: str) -> None:
        with self._lock:
            self._case_leases.pop(case_id, None)
            if self._user_conc[actor_key] > 0:
                self._user_conc[actor_key] -= 1
            if self._global_conc > 0:
                self._global_conc -= 1


rate_limiter = LayeredRateLimiter()
