from __future__ import annotations

from datetime import datetime

from app.schemas.common import OrmModel


class DocumentRead(OrmModel):
    id: int
    filename: str
    content_type: str | None
    status: str
    error: str | None
    created_at: datetime
    chunk_count: int = 0
