# backend/app/schemas/stage_history.py
from datetime import date, datetime
from pydantic import BaseModel


class StageHistoryOut(BaseModel):
    id: int
    stage_id: int
    stage_name: str | None = None  # populated by JOIN in CRUD
    entered_at: date
    memo: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class StageTransition(BaseModel):
    stage_id: int
    entered_at: date
    memo: str | None = None
    rejection_reason: str | None = None
