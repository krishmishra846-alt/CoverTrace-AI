from __future__ import annotations

import json
import shutil
import threading
from pathlib import Path
from typing import Dict, List, Optional

from app.core.config import settings
from app.models.schemas import CaseRecord, utc_now_iso


class CaseStore:
    """Thread-safe local JSON store with temporary file management.
    Note: On ephemeral hosts (e.g. Render free tier), data resets on restart.
    """

    def __init__(self, store_file: Optional[Path] = None, upload_dir: Optional[Path] = None):
        self._lock = threading.RLock()
        self.store_file = store_file or settings.CASES_FILE
        self.upload_dir = upload_dir or settings.UPLOAD_DIR
        self._cases: Dict[str, CaseRecord] = {}
        self.store_file.parent.mkdir(parents=True, exist_ok=True)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        self._load()

    def _load(self) -> None:
        with self._lock:
            if not self.store_file.exists():
                return
            try:
                raw = json.loads(self.store_file.read_text(encoding="utf-8"))
                for case_id, payload in raw.items():
                    self._cases[case_id] = CaseRecord.model_validate(payload)
            except Exception:
                # Start cleanly if corrupted
                self._cases = {}

    def _save(self) -> None:
        with self._lock:
            serialized = {
                cid: case.model_dump(mode="json")
                for cid, case in self._cases.items()
            }
            tmp_path = self.store_file.with_suffix(".tmp")
            tmp_path.write_text(
                json.dumps(serialized, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            tmp_path.replace(self.store_file)

    def create(self, case: CaseRecord) -> CaseRecord:
        with self._lock:
            case.updated_at = utc_now_iso()
            self._cases[case.case_id] = case
            self._save()
            return case

    def get(self, case_id: str) -> Optional[CaseRecord]:
        with self._lock:
            return self._cases.get(case_id)

    def list_all(self) -> List[CaseRecord]:
        with self._lock:
            return sorted(
                self._cases.values(),
                key=lambda c: c.updated_at,
                reverse=True,
            )

    def save(self, case: CaseRecord) -> CaseRecord:
        with self._lock:
            case.updated_at = utc_now_iso()
            self._cases[case.case_id] = case
            self._save()
            return case

    def delete(self, case_id: str) -> bool:
        with self._lock:
            if case_id not in self._cases:
                return False
            del self._cases[case_id]
            case_dir = self.upload_dir / case_id
            if case_dir.exists():
                shutil.rmtree(case_dir, ignore_errors=True)
            self._save()
            return True

    def case_upload_dir(self, case_id: str) -> Path:
        path = self.upload_dir / case_id
        path.mkdir(parents=True, exist_ok=True)
        return path


case_store = CaseStore()
