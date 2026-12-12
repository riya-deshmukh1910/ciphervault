"""Registration and login logic."""

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    burn_dummy_verification,
    hash_password,
    password_needs_rehash,
    verify_password,
)
from app.models import User


class DuplicateUserError(Exception):
    """The email or username is already taken."""


class InvalidCredentialsError(Exception):
    """Email/password did not match, or the account is disabled."""


def register_user(db: Session, *, username: str, email: str, password: str) -> User:
    taken = db.scalar(
        select(User.id).where((User.email == email) | (func.lower(User.username) == username.lower())).limit(1)
    )
    if taken is not None:
        raise DuplicateUserError

    user = User(username=username, email=email, password_hash=hash_password(password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:  # two sign-ups raced past the check above
        db.rollback()
        raise DuplicateUserError from exc
    db.refresh(user)
    return user


def authenticate_user(db: Session, *, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        burn_dummy_verification(password)  # keep timing similar to a real check
        raise InvalidCredentialsError
    if not verify_password(password, user.password_hash) or not user.is_active:
        raise InvalidCredentialsError

    # Upgrade the stored hash if our Argon2 settings have become stronger since it was created.
    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
        db.commit()
    return user
