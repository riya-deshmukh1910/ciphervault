import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile

from app.core.errors import OperationError
from app.core.rate_limit import check_rate_limit, client_ip, limit_by_ip
from app.dependencies import CurrentUser, DbSession
from app.schemas.sharing import AccessRequest, SharedLinkListItem, SharedLinkOut
from app.services import sharing_service
from app.services.sharing_service import hash_token
from app.utils.uploads import attachment_headers, read_upload

router = APIRouter(prefix="/api/sharing", tags=["Secure sharing"])


def _fail(exc: OperationError) -> HTTPException:
    return HTTPException(exc.status_code, exc.message)


def _parse_bool(value: str) -> bool:
    return value.strip().lower() in {"1", "true", "yes", "on"}


@router.post("/create", response_model=SharedLinkOut, status_code=201)
def create(
    user: CurrentUser,
    db: DbSession,
    file: Annotated[UploadFile, File()],
    expiry: Annotated[str, Form()] = "24h",
    one_time: Annotated[str, Form()] = "false",
    max_access: Annotated[int | None, Form()] = None,
    password: Annotated[str | None, Form()] = None,
):
    check_rate_limit(f"share-create:{user.id}", 30, 60)
    data = read_upload(file, label="file")
    try:
        row, token = sharing_service.create_share(
            db, user, data=data, file_name=file.filename, expiry=expiry, one_time=_parse_bool(one_time),
            max_access=max_access, password=password or None,
        )
    except OperationError as exc:
        raise _fail(exc) from None
    return SharedLinkOut(
        id=row.id, token=token, file_name=row.file_name, expires_at=row.expires_at, one_time=row.one_time,
        max_access=row.max_access, password_protected=row.password_hash is not None, created_at=row.created_at,
    )


@router.get("", response_model=list[SharedLinkListItem])
def list_links(user: CurrentUser, db: DbSession):
    """Your links (without tokens — a token is shown only once, when the link is created)."""
    return [
        SharedLinkListItem(
            id=r.id, file_name=r.file_name, size_bytes=r.size_bytes, expires_at=r.expires_at, one_time=r.one_time,
            max_access=r.max_access, access_count=r.access_count, password_protected=r.password_hash is not None,
            status=status, created_at=r.created_at,
        )
        for r, status in sharing_service.list_shares(db, user)
    ]


@router.post("/access", dependencies=[Depends(limit_by_ip("share-access", 30, 60))])
def access(payload: AccessRequest, request: Request, db: DbSession):
    """Public: anyone holding the token may download. Limited per IP, and per IP+link to slow password guessing."""
    ip = client_ip(request)
    check_rate_limit(f"share-pw:{ip}:{hash_token(payload.token)[:16]}", 10, 60)
    try:
        data, name = sharing_service.access_share(db, payload.token, payload.password, ip)
    except OperationError as exc:
        raise _fail(exc) from None
    return Response(data, media_type="application/octet-stream", headers=attachment_headers(name))


@router.delete("/{share_id}")
def revoke(share_id: uuid.UUID, user: CurrentUser, db: DbSession):
    try:
        sharing_service.revoke_share(db, user, share_id)
    except OperationError as exc:
        raise _fail(exc) from None
    return {"status": "revoked"}
