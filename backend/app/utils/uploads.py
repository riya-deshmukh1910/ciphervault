"""Safe handling of uploaded files."""

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings


def read_upload(file: UploadFile, *, label: str = "file") -> bytes:
    """Read an upload fully but refuse anything over MAX_UPLOAD_MB (reads at most limit+1 bytes)."""
    limit = get_settings().max_upload_bytes
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"The {label} is too large (maximum {get_settings().MAX_UPLOAD_MB} MB).")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"The {label} is empty.")
    return data


def attachment_headers(file_name: str) -> dict[str, str]:
    """Content-Disposition for downloads. Plain ASCII name first (what our frontend reads), UTF-8 name for browsers."""
    from urllib.parse import quote

    ascii_name = "".join(c if 32 < ord(c) < 127 and c not in '"\\;' else "_" for c in file_name) or "download"
    value = f'attachment; filename="{ascii_name}"'
    if ascii_name != file_name:
        value += f"; filename*=UTF-8''{quote(file_name)}"
    return {"Content-Disposition": value}
