"""Private object storage for shared files. The database only keeps metadata, never file bytes.

Two interchangeable back-ends:
  * LocalStorage    - a folder on the server's disk (fine for development; on Render's free tier the disk is wiped on redeploy)
  * SupabaseStorage - a PRIVATE Supabase Storage bucket, accessed from the server with the service key (use this in production)

Files are also encrypted before they are stored (see app/services/sharing_service.py), so even someone who can read the
storage cannot read the files.
"""

import re
from functools import lru_cache
from pathlib import Path
from typing import Protocol

import httpx

from app.core.config import get_settings

_KEY_RE = re.compile(r"^[a-f0-9]{32}$")


class StorageError(Exception):
    pass


class Storage(Protocol):
    def put(self, key: str, data: bytes) -> None: ...
    def get(self, key: str) -> bytes: ...
    def delete(self, key: str) -> None: ...


def _check_key(key: str) -> str:
    if not _KEY_RE.match(key):  # keys are always random hex, which also rules out path tricks like "../"
        raise StorageError("invalid storage key")
    return key


class LocalStorage:
    def __init__(self, directory: str):
        self.root = Path(directory).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        return self.root / _check_key(key)

    def put(self, key: str, data: bytes) -> None:
        tmp = self._path(key).with_suffix(".tmp")
        tmp.write_bytes(data)
        tmp.replace(self._path(key))

    def get(self, key: str) -> bytes:
        try:
            return self._path(key).read_bytes()
        except FileNotFoundError:
            raise StorageError("file not found") from None

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)


class SupabaseStorage:
    def __init__(self, url: str, service_key: str, bucket: str, client: httpx.Client | None = None):
        self.base = f"{url.rstrip('/')}/storage/v1/object/{bucket}"
        self.headers = {"Authorization": f"Bearer {service_key}", "apikey": service_key}
        self.client = client or httpx.Client(timeout=30)

    def _url(self, key: str) -> str:
        return f"{self.base}/{_check_key(key)}"

    def put(self, key: str, data: bytes) -> None:
        r = self.client.post(self._url(key), content=data, headers={**self.headers, "Content-Type": "application/octet-stream"})
        if r.status_code >= 300:
            raise StorageError(f"upload failed ({r.status_code})")

    def get(self, key: str) -> bytes:
        r = self.client.get(self._url(key), headers=self.headers)
        if r.status_code >= 300:
            raise StorageError(f"download failed ({r.status_code})")
        return r.content

    def delete(self, key: str) -> None:
        r = self.client.delete(self._url(key), headers=self.headers)
        if r.status_code >= 300 and r.status_code != 404:
            raise StorageError(f"delete failed ({r.status_code})")


@lru_cache
def get_storage() -> Storage:
    s = get_settings()
    if s.STORAGE_BACKEND == "supabase":
        return SupabaseStorage(s.SUPABASE_URL, s.SUPABASE_SERVICE_KEY, s.SUPABASE_BUCKET)
    return LocalStorage(s.STORAGE_DIR)
