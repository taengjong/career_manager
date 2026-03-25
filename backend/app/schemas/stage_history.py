# backend/app/schemas/stage_history.py
from datetime import date, datetime
from pydantic import BaseModel


class StageHistoryOut(BaseModel):
    id: int
    stage: str
    entered_at: date
    memo: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class StageTransition(BaseModel):
    stage: str
    entered_at: date
    memo: str | None = None
