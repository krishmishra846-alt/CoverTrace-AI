from __future__ import annotations

import logging
import random
import threading
import time
from dataclasses import dataclass
from typing import Any, List, Optional

from app.core.config import settings
from app.services.rate_limiter import RateLimitExceededError, _pseudonym, rate_limiter

logger = logging.getLogger("covertrace.gemini_gateway")


@dataclass
class CircuitBreakerState:
    state: str = "CLOSED"  # CLOSED | OPEN | HALF_OPEN
    consecutive_failures: int = 0
    opened_until: float = 0.0


class GeminiGateway:
    """Single centralized Gemini API security gateway.
    Enforces:
    - Server-side only API key handling (never logged or returned)
    - Layered rate limits (per-user / per-guest / per-demo / global RPM & RPD)
    - Atomic token budget reservation & settlement
    - Bounded exponential backoff with jitter (never retries 400/401/403)
    - Circuit breaker (CLOSED -> OPEN -> HALF_OPEN)
    - Sanitized usage event recording
    """

    def __init__(self) -> None:
        self._cb_lock = threading.RLock()
        self._cb = CircuitBreakerState()
        self._usage_log: List[dict] = []

    def reset_for_tests(self) -> None:
        with self._cb_lock:
            self._cb = CircuitBreakerState()
            self._usage_log.clear()

    def _check_circuit(self) -> None:
        now = time.time()
        with self._cb_lock:
            if self._cb.state == "OPEN":
                if now < self._cb.opened_until:
                    wait_s = max(1, int(self._cb.opened_until - now))
                    raise RateLimitExceededError(
                        code="PROVIDER_CIRCUIT_OPEN",
                        message="AI provider is temporarily cooling down after repeated rate limits. Please retry shortly.",
                        retry_after_seconds=wait_s,
                        limit=0,
                        remaining=0,
                        reset_epoch=int(self._cb.opened_until),
                    )
                self._cb.state = "HALF_OPEN"

    def _record_success(self) -> None:
        with self._cb_lock:
            self._cb.state = "CLOSED"
            self._cb.consecutive_failures = 0
            self._cb.opened_until = 0.0

    def _record_provider_failure(self, status_code: Optional[int] = None) -> None:
        with self._cb_lock:
            self._cb.consecutive_failures += 1
            if self._cb.consecutive_failures >= 3 or status_code == 429:
                self._cb.state = "OPEN"
                self._cb.opened_until = time.time() + 30.0

    @staticmethod
    def estimate_tokens(contents: Any) -> int:
        text = str(contents)
        return max(32, min(32000, len(text) // 4 + 64))

    def _enforce_limits(self, actor_id: str, workspace_mode: str, estimated_tokens: int) -> str:
        actor_hash = _pseudonym(f"{workspace_mode}:{actor_id}")
        if workspace_mode == "guest":
            rpm = settings.GEMINI_GUEST_RPM_LIMIT
            rpd = settings.GEMINI_GUEST_RPD_LIMIT
        elif workspace_mode == "demo":
            rpm = settings.GEMINI_DEMO_RPM_LIMIT
            rpd = settings.GEMINI_USER_RPD_LIMIT
        else:
            rpm = settings.GEMINI_USER_RPM_LIMIT
            rpd = settings.GEMINI_USER_RPD_LIMIT

        rate_limiter.check_and_consume(f"ct:rate:{workspace_mode}:{actor_hash}:rpm", rpm, 60)
        rate_limiter.check_and_consume(f"ct:rate:{workspace_mode}:{actor_hash}:rpd", rpd, 86400)
        rate_limiter.check_and_consume("ct:rate:global:gemini:rpm", settings.GEMINI_GLOBAL_RPM_LIMIT, 60)
        rate_limiter.check_and_consume("ct:rate:global:gemini:rpd", settings.GEMINI_GLOBAL_RPD_LIMIT, 86400)

        rate_limiter.reserve_tokens(actor_hash, estimated_tokens)
        return actor_hash

    def _log_usage(
        self,
        *,
        workspace_mode: str,
        case_id: Optional[str],
        model: str,
        request_type: str,
        est_tokens: int,
        actual_in: int,
        actual_out: int,
        status_label: str,
        error_code: Optional[str],
        duration_ms: int,
    ) -> None:
        # Sanitized record ONLY — never stores API keys, prompts, or document text
        entry = {
            "workspace_mode": workspace_mode,
            "case_id": case_id,
            "model_identifier": model,
            "request_type": request_type,
            "estimated_input_tokens": est_tokens,
            "actual_input_tokens": actual_in,
            "actual_output_tokens": actual_out,
            "response_status": status_label,
            "provider_error_code": error_code,
            "request_duration_ms": duration_ms,
        }
        self._usage_log.append(entry)
        if len(self._usage_log) > 200:
            self._usage_log = self._usage_log[-200:]
        logger.info(
            "gemini_gateway mode=%s model=%s status=%s in_tok=%s out_tok=%s dur_ms=%s",
            workspace_mode,
            model,
            status_label,
            actual_in,
            actual_out,
            duration_ms,
        )

    def generate_content(
        self,
        *,
        actor_id: str,
        workspace_mode: str,
        case_id: Optional[str],
        contents: Any,
        config: Any,
        request_type: str = "agent_step",
    ) -> Any:
        if not settings.has_gemini_key:
            raise RuntimeError("GEMINI_API_KEY is not configured.")

        self._check_circuit()
        est_tokens = self.estimate_tokens(contents)
        actor_hash = self._enforce_limits(actor_id, workspace_mode, est_tokens)

        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        t0 = time.perf_counter()
        last_exc: Optional[Exception] = None

        try:
            for attempt in range(settings.MAX_MODEL_RETRIES + 1):
                try:
                    resp = client.models.generate_content(
                        model=settings.GEMINI_MODEL,
                        contents=contents,
                        config=config,
                    )
                    usage = getattr(resp, "usage_metadata", None)
                    actual_in = int(getattr(usage, "prompt_token_count", est_tokens) or est_tokens)
                    actual_out = int(getattr(usage, "candidates_token_count", 0) or 0)
                    rate_limiter.settle_tokens(actor_hash, est_tokens, actual_in + actual_out)
                    self._record_success()
                    self._log_usage(
                        workspace_mode=workspace_mode,
                        case_id=case_id,
                        model=settings.GEMINI_MODEL,
                        request_type=request_type,
                        est_tokens=est_tokens,
                        actual_in=actual_in,
                        actual_out=actual_out,
                        status_label="ok",
                        error_code=None,
                        duration_ms=max(1, int((time.perf_counter() - t0) * 1000)),
                    )
                    return resp
                except Exception as exc:
                    last_exc = exc
                    msg = str(exc)
                    # Never retry 400/401/403 client/auth errors
                    if any(code in msg for code in ("400", "401", "403", "INVALID_ARGUMENT", "PERMISSION_DENIED")):
                        rate_limiter.settle_tokens(actor_hash, est_tokens, 0)
                        self._log_usage(
                            workspace_mode=workspace_mode,
                            case_id=case_id,
                            model=settings.GEMINI_MODEL,
                            request_type=request_type,
                            est_tokens=est_tokens,
                            actual_in=0,
                            actual_out=0,
                            status_label="client_error",
                            error_code="PROVIDER_CLIENT_ERROR",
                            duration_ms=max(1, int((time.perf_counter() - t0) * 1000)),
                        )
                        raise

                    is_429 = "429" in msg or "RESOURCE_EXHAUSTED" in msg
                    if is_429:
                        self._record_provider_failure(429)
                    if attempt < settings.MAX_MODEL_RETRIES:
                        backoff = (2 ** attempt) * 0.5 + random.uniform(0.05, 0.25)
                        time.sleep(backoff)
                    else:
                        self._record_provider_failure(503 if not is_429 else 429)

            rate_limiter.settle_tokens(actor_hash, est_tokens, 0)
            self._log_usage(
                workspace_mode=workspace_mode,
                case_id=case_id,
                model=settings.GEMINI_MODEL,
                request_type=request_type,
                est_tokens=est_tokens,
                actual_in=0,
                actual_out=0,
                status_label="failed",
                error_code=type(last_exc).__name__ if last_exc else "PROVIDER_ERROR",
                duration_ms=max(1, int((time.perf_counter() - t0) * 1000)),
            )
            raise last_exc or RuntimeError("Gemini provider request failed.")
        except RateLimitExceededError:
            rate_limiter.settle_tokens(actor_hash, est_tokens, 0)
            raise


gemini_gateway = GeminiGateway()
