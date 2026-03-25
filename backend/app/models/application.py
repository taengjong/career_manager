# backend/app/models/application.py
from datetime import datetime, date
from sqlalchemy import String, Text, Date, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

STAGES = ["서류준비", "지원완료", "서류합격", "면접", "최종합격", "탈락"]


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    company_name: Mapped[str] = mapped_column(String)
    position: Mapped[str] = mapped_column(String)
    apply_date: Mapped[date] = mapped_column(Date)
    current_stage: Mapped[str] = mapped_column(String, default="서류준비")
    job_url: Mapped[str | None] = mapped_column(Text)
    notes_markdown: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    stage_histories: Mapped[list["StageHistory"]] = relationship(
        "StageHistory", back_populates="application", cascade="all, delete-orphan"
    )
