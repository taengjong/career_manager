# backend/app/schemas/application_stage.py
from datetime import datetime
from pydantic import BaseModel


class ApplicationStageOut(BaseModel):
    id: int
    application_id: int
    name: str
    order: int
    notes: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class StageCreate(BaseModel):
    name: str


class StageRename(BaseModel):
    name: str


class StageReorder(BaseModel):
    stage_ids: list[int]


class StageNotesUpdate(BaseModel):
    notes: str
