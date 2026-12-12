import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SharedLinkOut(BaseModel):
    id: uuid.UUID
    token: str
    file_name: str
    expires_at: datetime
    one_time: bool
    max_access: int | None
    password_protected: bool
    created_at: datetime


class SharedLinkListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    file_name: str
    size_bytes: int
    expires_at: datetime
    one_time: bool
    max_access: int | None
    access_count: int
    password_protected: bool
    status: str
    created_at: datetime


class AccessRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str | None = Field(default=None, max_length=128)
