# backend/app/crud/applications.py
from datetime import date, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from app.models.application import Application, STAGES
from app.models.stage_history import StageHistory
from app.schemas.application import ApplicationCreate, ApplicationUpdate
from app.schemas.stage_history import StageTransition


def get_applications(db: Session, stage: str | None = None, search: str | None = None):
    q = db.query(Application)
    if stage:
        q = q.filter(Application.current_stage == stage)
    if search:
        pattern = f"%{search}%"
        q = q.filter(
            or_(
                Application.company_name.ilike(pattern),
                Application.position.ilike(pattern),
            )
        )
    return q.order_by(Application.created_at.desc()).all()


def get_application(db: Session, app_id: int) -> Application | None:
    return db.query(Application).filter(Application.id == app_id).first()


def create_application(db: Session, data: ApplicationCreate) -> Application:
    application = Application(**data.model_dump())
    db.add(application)
    db.flush()
    # 최초 단계 히스토리 자동 생성
    history = StageHistory(
        application_id=application.id,
        stage=application.current_stage,
        entered_at=application.apply_date,
    )
    db.add(history)
    db.commit()
    db.refresh(application)
    return application


def update_application(db: Session, app_id: int, data: ApplicationUpdate) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(application, field, value)
    db.commit()
    db.refresh(application)
    return application


def delete_application(db: Session, app_id: int) -> bool:
    application = get_application(db, app_id)
    if not application:
        return False
    db.delete(application)
    db.commit()
    return True


def transition_stage(db: Session, app_id: int, data: StageTransition) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.current_stage = data.stage
    history = StageHistory(
        application_id=app_id,
        stage=data.stage,
        entered_at=data.entered_at,
        memo=data.memo,
    )
    db.add(history)
    db.commit()
    db.refresh(application)
    return application


def update_notes(db: Session, app_id: int, notes_markdown: str) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.notes_markdown = notes_markdown
    db.commit()
    db.refresh(application)
    return application


def get_dashboard_stats(db: Session) -> dict:
    total = db.query(Application).count()

    by_stage = {stage: 0 for stage in STAGES}
    rows = db.query(Application.current_stage, func.count()).group_by(Application.current_stage).all()
    for stage, count in rows:
        by_stage[stage] = count

    today = date.today()
    cutoff = today + timedelta(days=14)
    interview_apps = (
        db.query(Application)
        .filter(Application.current_stage == "면접")
        .all()
    )
    upcoming = []
    for a in interview_apps:
        latest_history = (
            db.query(StageHistory)
            .filter(StageHistory.application_id == a.id, StageHistory.stage == "면접")
            .order_by(StageHistory.entered_at.desc())
            .first()
        )
        if latest_history and today <= latest_history.entered_at <= cutoff:
            upcoming.append({
                "application_id": a.id,
                "company_name": a.company_name,
                "position": a.position,
                "interview_date": latest_history.entered_at.isoformat(),
            })
    upcoming.sort(key=lambda x: x["interview_date"])

    recent_histories = (
        db.query(StageHistory)
        .join(Application)
        .order_by(StageHistory.created_at.desc())
        .limit(5)
        .all()
    )
    recent_activity = [
        {
            "application_id": h.application_id,
            "company_name": h.application.company_name,
            "action": f"{h.stage} 단계로 이동",
            "timestamp": h.created_at.isoformat(),
        }
        for h in recent_histories
    ]

    return {
        "total": total,
        "by_stage": by_stage,
        "upcoming_interviews": upcoming,
        "recent_activity": recent_activity,
    }
