# backend/app/models/application.py
from datetime import datetime, date
from sqlalchemy import String, Text, Date, DateTime, Integer, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

APPLICATION_STATUSES = ["진행중", "합격", "탈락"]
DEFAULT_STAGES = ["서류", "1차 면접", "2차 면접", "입사 준비", "합격", "탈락"]

# Backward-compat alias for old code that still imports STAGES
STAGES = ["서류준비", "지원완료", "서류합격", "면접", "최종합격", "탈락"]


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    company_name: Mapped[str] = mapped_column(String)
    position: Mapped[str] = mapped_column(String)
    apply_date: Mapped[date] = mapped_column(Date)
    deadline_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    current_stage_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("application_stages.id", use_alter=True, name="fk_current_stage"), nullable=True
    )
    status: Mapped[str] = mapped_column(String, default="진행중", nullable=False)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    job_url: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    stages: Mapped[list["ApplicationStage"]] = relationship(
        "ApplicationStage",
        back_populates="application",
        cascade="all, delete-orphan",
        foreign_keys="ApplicationStage.application_id",
        order_by="ApplicationStage.order",
    )
    current_stage: Mapped["ApplicationStage | None"] = relationship(
        "ApplicationStage",
        foreign_keys=[current_stage_id],
        primaryjoin="Application.current_stage_id == ApplicationStage.id",
    )
    stage_histories: Mapped[list["StageHistory"]] = relationship(
        "StageHistory", back_populates="application", cascade="all, delete-orphan"
    )
