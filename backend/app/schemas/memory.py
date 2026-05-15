from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import OrmModel


class MemoryRead(OrmModel):
    id: int
    content: str
    sensitive: bool
    created_at: datetime
    updated_at: datetime


class MemoryCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class MemoryUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)
