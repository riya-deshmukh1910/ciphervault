from fastapi import APIRouter, HTTPException, Request, status

from app.core.rate_limit import check_rate_limit, client_ip

from app.core.security import create_access_token
from app.dependencies import CurrentUser, DbSession
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut
from app.services.auth_service import (
    DuplicateUserError,
    InvalidCredentialsError,
    authenticate_user,
    register_user,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: DbSession, request: Request):
    check_rate_limit(f"register:{client_ip(request)}", 10, 3600)
    try:
        return register_user(db, username=payload.username, email=payload.email, password=payload.password)
    except DuplicateUserError:
        raise HTTPException(status.HTTP_409_CONFLICT, "That email or username is already registered.") from None


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: DbSession, request: Request):
    # Slow down password guessing: per address+account, and per address overall.
    ip = client_ip(request)
    check_rate_limit(f"login:{ip}:{payload.email}", 8, 300)
    check_rate_limit(f"login-ip:{ip}", 40, 300)
    try:
        user = authenticate_user(db, email=payload.email, password=payload.password)
    except InvalidCredentialsError:
        # One message for "no such user" and "wrong password" so attackers can't tell them apart.
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None
    return TokenResponse(access_token=create_access_token(str(user.id)), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(current_user: CurrentUser):
    return current_user
