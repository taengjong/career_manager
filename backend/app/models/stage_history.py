# backend/app/models/stage_history.py
from datetime import datetime, date
from sqlalchemy import Text, Date, DateTime, Integer, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class StageHistory(Base):
    __tablename__ = "stage_histories"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), nullable=False
    )
    stage_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("application_stages.id", ondelete="CASCADE"), nullable=False
    )
    entered_at: Mapped[date] = mapped_column(Date, nullable=False)
    memo: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    application: Mapped["Application"] = relationship("Application", back_populates="stage_histories")
    stage_ref: Mapped["ApplicationStage"] = relationship("ApplicationStage", back_populates="stage_histories")
