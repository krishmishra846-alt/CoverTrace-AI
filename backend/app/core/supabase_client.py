from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import settings
from app.models.schemas import CaseRecord

logger = logging.getLogger("covertrace.supabase")


class SupabasePersistenceAdapter:
    """Server-side Supabase PostgREST + Storage adapter.
    Uses SUPABASE_SECRET_KEY strictly on the backend (never exposed to clients).
    Gracefully no-ops when SUPABASE_URL is not configured.
    """

    def __init__(self) -> None:
        self.url = settings.SUPABASE_URL
        self.key = settings.SUPABASE_SECRET_KEY

    @property
    def configured(self) -> bool:
        return bool(self.url and self.key and self.url.startswith("http"))

    def _headers(self, prefer: str = "resolution=merge-duplicates,return=minimal") -> Dict[str, str]:
        return {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Content-Type": "application/json",
            "Prefer": prefer,
        }

    def health_check(self) -> bool:
        if not self.configured:
            return False
        try:
            with httpx.Client(timeout=4.0) as client:
                r = client.get(f"{self.url}/rest/v1/cases?select=id&limit=1", headers=self._headers("return=minimal"))
                return r.status_code in (200, 206)
        except Exception as exc:
            logger.warning("Supabase check failed: %s", type(exc).__name__)
            return False

    def sync_case(self, case: CaseRecord) -> bool:
        """Persist core case record + metadata to Supabase asynchronously/best-effort."""
        if not self.configured:
            return False
        try:
            payload = {
                "id": case.case_id,
                "title": case.title,
                "case_type": case.case_type.value,
                "case_status": case.case_status.value,
                "insurer_name": case.insurer_name,
                "hospital_name": case.hospital_name,
                "claim_reference": case.claim_reference,
                "policyholder_alias": case.policyholder_alias,
                "is_sample": case.is_sample,
                "runtime_mode": case.runtime_mode,
                "review_status": case.review_status,
                "metadata": {
                    "document_count": len(case.documents),
                    "finding_count": len(case.findings),
                    "financial_summary": case.financial_summary.model_dump(mode="json") if case.financial_summary else None,
                },
                "updated_at": case.updated_at,
            }
            with httpx.Client(timeout=6.0) as client:
                client.post(f"{self.url}/rest/v1/cases", headers=self._headers(), json=payload)
            return True
        except Exception as exc:
            logger.warning("Supabase sync skipped: %s", type(exc).__name__)
            return False

    def save_language_preference(self, user_id: str, lang: str) -> bool:
        if not self.configured or lang not in ("en", "hi", "mr"):
            return False
        try:
            with httpx.Client(timeout=5.0) as client:
                r = client.post(
                    f"{self.url}/rest/v1/profiles",
                    headers=self._headers(),
                    json={"id": user_id, "preferred_language": lang},
                )
                return r.status_code in (200, 201, 204)
        except Exception:
            return False


supabase_adapter = SupabasePersistenceAdapter()
