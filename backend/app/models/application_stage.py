# backend/app/models/application_stage.py
from datetime import datetime
from sqlalchemy import String, Text, Integer, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class ApplicationStage(Base):
    __tablename__ = "application_stages"
    __table_args__ = (UniqueConstraint("application_id", "order", name="uq_app_stage_order"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    application: Mapped["Application"] = relationship(
        "Application", back_populates="stages", foreign_keys=[application_id]
    )
    stage_histories: Mapped[list["StageHistory"]] = relationship(
        "StageHistory", back_populates="stage_ref"
    )
