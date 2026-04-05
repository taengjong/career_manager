# backend/app/schemas/application.py
from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel
from app.schemas.stage_history import StageHistoryOut
from app.schemas.application_stage import ApplicationStageOut


class ApplicationCreate(BaseModel):
    company_name: str
    position: str
    apply_date: date
    deadline_date: date | None = None
    job_url: str | None = None


class ApplicationUpdate(BaseModel):
    company_name: str | None = None
    position: str | None = None
    apply_date: date | None = None
    deadline_date: date | None = None
    job_url: str | None = None
    status: str | None = None
    rejection_reason: str | None = None


class StatusUpdate(BaseModel):
    status: Literal["진행중", "합격", "탈락"]
    rejection_reason: str | None = None


class ApplicationOut(BaseModel):
    """Used in list endpoints — no stages list."""
    id: int
    company_name: str
    position: str
    apply_date: date
    deadline_date: date | None
    current_stage_id: int | None
    current_stage_name: str | None
    status: str
    rejection_reason: str | None
    job_url: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ApplicationDetail(ApplicationOut):
    """Used in detail endpoint — includes stages list and history."""
    stages: list[ApplicationStageOut] = []
    stage_histories: list[StageHistoryOut] = []


class NotesUpdate(BaseModel):
    notes: str
