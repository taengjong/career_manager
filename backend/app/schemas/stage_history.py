# backend/app/schemas/stage_history.py
from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel

StageType = Literal["서류준비", "지원완료", "서류합격", "면접", "최종합격", "탈락"]


class StageHistoryOut(BaseModel):
    id: int
    stage: str
    entered_at: date
    memo: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class StageTransition(BaseModel):
    stage: StageType
    entered_at: date
    memo: str | None = None
