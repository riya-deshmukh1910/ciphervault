import re
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.core.errors import OperationError
from app.core.rate_limit import check_rate_limit
from app.dependencies import CurrentUser, DbSession
from app.models import SecurityReport
from app.services import analyzer_service
from app.utils.files import safe_file_name
from app.utils.uploads import read_upload

router = APIRouter(prefix="/api/analyzer", tags=["Security analyzer"])
_HASH = re.compile(r"^[0-9a-fA-F]{64}$")


@router.post("/scan")
def scan(user: CurrentUser, db: DbSession, image: Annotated[UploadFile, File()], trusted_hash: Annotated[str | None, Form()] = None):
    check_rate_limit(f"scan:{user.id}", 30, 60)
    trusted = (trusted_hash or "").strip() or None
    if trusted and not _HASH.match(trusted):
        raise HTTPException(400, "The trusted hash must be a 64-character SHA-256 hex string.")
    name = safe_file_name(image.filename) or "image"
    data = read_upload(image, label="image")
    try:
        report = analyzer_service.analyze(data, name, trusted)
    except OperationError as exc:
        raise HTTPException(exc.status_code, exc.message) from None

    row = SecurityReport(
        user_id=user.id, file_name=name, file_size=len(data), sha256=report["sha256"], verdict=report["verdict"],
        integrity_status=report["integrity"]["status"], summary=report["summary"], report=report,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {**report, "created_at": row.created_at}
