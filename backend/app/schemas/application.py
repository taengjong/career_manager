# backend/app/schemas/application.py
from datetime import date, datetime
from pydantic import BaseModel
from app.schemas.stage_history import StageHistoryOut


class ApplicationCreate(BaseModel):
    company_name: str
    position: str
    apply_date: date
    job_url: str | None = None


class ApplicationUpdate(BaseModel):
    company_name: str | None = None
    position: str | None = None
    apply_date: date | None = None
    job_url: str | None = None


class ApplicationDetail(BaseModel):
    id: int
    company_name: str
    position: str
    apply_date: date
    current_stage: str
    job_url: str | None
    notes_markdown: str | None
    created_at: datetime
    updated_at: datetime
    stage_histories: list[StageHistoryOut] = []

    model_config = {"from_attributes": True}


class NotesUpdate(BaseModel):
    notes_markdown: str
