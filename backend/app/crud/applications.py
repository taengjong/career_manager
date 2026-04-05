# backend/app/crud/applications.py
from datetime import date
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from app.models.application import Application, APPLICATION_STATUSES
from app.models.application_stage import ApplicationStage
from app.models.stage_history import StageHistory
from app.schemas.application import ApplicationCreate, ApplicationUpdate, StatusUpdate
from app.schemas.stage_history import StageTransition
from app.crud.stages import create_default_stages


def _current_stage_name(app: Application) -> str | None:
    if app.current_stage_id is None:
        return None
    if app.current_stage:
        return app.current_stage.name
    return None


def get_applications(db: Session, status: str | None = None, search: str | None = None):
    q = db.query(Application)
    if status:
        q = q.filter(Application.status == status)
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
    application = Application(
        **data.model_dump(),
        status="진행중",
        current_stage_id=None,
    )
    db.add(application)
    db.flush()
    # Create default stages
    stages = create_default_stages(db, application.id)
    # Set current stage to "서류" (first default stage)
    application.current_stage_id = stages[0].id
    # Initial stage history
    history = StageHistory(
        application_id=application.id,
        stage_id=stages[0].id,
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
    # Null out current_stage_id first to break the circular FK dependency
    # between Application.current_stage_id → ApplicationStage and
    # ApplicationStage.application_id → Application before cascade delete.
    application.current_stage_id = None
    db.flush()
    db.delete(application)
    db.commit()
    return True


def transition_stage(db: Session, app_id: int, data: StageTransition) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.current_stage_id = data.stage_id
    history = StageHistory(
        application_id=app_id,
        stage_id=data.stage_id,
        entered_at=data.entered_at,
        memo=data.memo,
    )
    db.add(history)
    # Auto-update status based on stage name
    stage = db.query(ApplicationStage).filter(ApplicationStage.id == data.stage_id).first()
    if stage:
        if stage.name == "합격":
            application.status = "합격"
            application.rejection_reason = None
        elif stage.name == "탈락":
            application.status = "탈락"
            application.rejection_reason = data.rejection_reason
        elif application.status in ("합격", "탈락"):
            # Non-terminal stage: reset to 진행중
            application.status = "진행중"
            application.rejection_reason = None
    db.commit()
    db.refresh(application)
    return application


def update_status(db: Session, app_id: int, data: StatusUpdate) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.status = data.status
    if data.status == "진행중":
        application.rejection_reason = None
    elif data.status == "탈락":
        application.rejection_reason = data.rejection_reason
    elif data.status == "합격":
        application.rejection_reason = None
    db.commit()
    db.refresh(application)
    return application


def update_notes(db: Session, app_id: int, notes: str) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.notes = notes
    db.commit()
    db.refresh(application)
    return application


def get_dashboard_stats(db: Session) -> dict:
    total = db.query(Application).count()

    by_status = {s: 0 for s in APPLICATION_STATUSES}
    rows = db.query(Application.status, func.count()).group_by(Application.status).all()
    for status, count in rows:
        by_status[status] = count

    today = date.today()

    # ── upcoming_events ────────────────────────────────────────────────────────
    # 1. Deadline items: 진행중 apps with a future deadline_date
    deadline_apps = (
        db.query(Application)
        .filter(Application.status == "진행중")
        .filter(Application.deadline_date != None)  # noqa: E711
        .filter(Application.deadline_date >= today)
        .all()
    )
    upcoming_events = []
    for a in deadline_apps:
        days_until = (a.deadline_date - today).days
        upcoming_events.append({
            "type": "deadline",
            "application_id": a.id,
            "company_name": a.company_name,
            "position": a.position,
            "stage_name": "서류 마감",
            "date": a.deadline_date.isoformat(),
            "days_until": days_until,
        })

    # 2. Interview items: 진행중 apps whose current stage name contains "면접"
    #    and whose latest StageHistory.entered_at for that stage is >= today
    interview_apps = (
        db.query(Application)
        .join(ApplicationStage, Application.current_stage_id == ApplicationStage.id)
        .filter(Application.status == "진행중")
        .filter(ApplicationStage.name.like("%면접%"))
        .all()
    )
    for a in interview_apps:
        latest_history = (
            db.query(StageHistory)
            .filter(
                StageHistory.application_id == a.id,
                StageHistory.stage_id == a.current_stage_id,
            )
            .order_by(StageHistory.entered_at.desc())
            .first()
        )
        if latest_history and latest_history.entered_at >= today:
            days_until = (latest_history.entered_at - today).days
            upcoming_events.append({
                "type": "interview",
                "application_id": a.id,
                "company_name": a.company_name,
                "position": a.position,
                "stage_name": a.current_stage.name,
                "date": latest_history.entered_at.isoformat(),
                "days_until": days_until,
            })

    upcoming_events.sort(key=lambda x: x["date"])

    # ── awaiting_results ───────────────────────────────────────────────────────
    # 진행중 apps where the current stage's latest entered_at is strictly before today
    active_apps = (
        db.query(Application)
        .join(ApplicationStage, Application.current_stage_id == ApplicationStage.id)
        .filter(Application.status == "진행중")
        .all()
    )
    awaiting_results = []
    for a in active_apps:
        latest_history = (
            db.query(StageHistory)
            .filter(
                StageHistory.application_id == a.id,
                StageHistory.stage_id == a.current_stage_id,
            )
            .order_by(StageHistory.entered_at.desc())
            .first()
        )
        if latest_history and latest_history.entered_at < today:
            days_elapsed = (today - latest_history.entered_at).days
            awaiting_results.append({
                "application_id": a.id,
                "company_name": a.company_name,
                "position": a.position,
                "stage_name": a.current_stage.name,
                "entered_at": latest_history.entered_at.isoformat(),
                "days_elapsed": days_elapsed,
            })

    awaiting_results.sort(key=lambda x: x["days_elapsed"], reverse=True)
    awaiting_results = awaiting_results[:5]

    # ── recent_activity ────────────────────────────────────────────────────────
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
            "action": f"{h.stage_ref.name} 단계로 이동",
            "timestamp": h.created_at.isoformat(),
        }
        for h in recent_histories
    ]

    return {
        "total": total,
        "by_status": by_status,
        "upcoming_events": upcoming_events,
        "awaiting_results": awaiting_results,
        "recent_activity": recent_activity,
    }
