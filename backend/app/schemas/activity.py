import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

OperationType = Literal[
    "text_encrypt",
    "text_decrypt",
    "image_encode",
    "image_extract",
    "image_encrypt",
    "image_decrypt",
    "link_create",
    "security_scan",
]


class ActivityItem(BaseModel):
    id: uuid.UUID
    operation: OperationType
    status: Literal["success", "failed"]
    file_name: str | None = None
    details: str | None = None
    created_at: datetime


class Overview(BaseModel):
    text_encrypt: int
    text_decrypt: int
    image_encode: int
    image_extract: int
    image_encrypt: int
    image_decrypt: int
    links_created: int
    links_active: int
    scans_total: int
    scans_flagged: int


class DailyActivity(BaseModel):
    date: str  # YYYY-MM-DD (UTC)
    count: int


class DashboardStats(BaseModel):
    total_messages_encrypted: int
    total_images_processed: int
    total_links_generated: int
    total_security_scans: int
    recent_activities: list[ActivityItem]
    overview: Overview
    daily_activity: list[DailyActivity]
