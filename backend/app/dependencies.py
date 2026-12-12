"""Reusable FastAPI dependencies."""

import uuid
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import TokenError, decode_access_token
from app.models import User

DbSession = Annotated[Session, Depends(get_db)]

_bearer = HTTPBearer(auto_error=False)

_UNAUTHORIZED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not authenticated. Please sign in again.",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    """Return the signed-in user, or reply 401. Add `CurrentUser` to any route that needs login."""
    if credentials is None:
        raise _UNAUTHORIZED
    try:
        user_id = uuid.UUID(decode_access_token(credentials.credentials))
    except (TokenError, ValueError):
        raise _UNAUTHORIZED from None

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise _UNAUTHORIZED
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def kdf_rate_limit(current_user: CurrentUser) -> None:
    """Password-based encryption is deliberately slow and memory-hungry, so limit how often one user can trigger it."""
    from app.core.rate_limit import check_rate_limit

    check_rate_limit(f"kdf:{current_user.id}", limit=40, window_seconds=60)
