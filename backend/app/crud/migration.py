# backend/app/crud/migration.py
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.models.application import Application, DEFAULT_STAGES
from app.models.application_stage import ApplicationStage
from app.models.stage_history import StageHistory

# Maps old stage TEXT values → index into DEFAULT_STAGES (0-based)
_STAGE_MAP = {
    "서류준비": 0, "지원완료": 0, "서류합격": 1,
    "면접": 1, "최종합격": 3, "탈락": 0,
}
# Maps old stage TEXT values → new status
_STATUS_MAP = {
    "서류준비": "진행중", "지원완료": "진행중", "서류합격": "진행중",
    "면접": "진행중", "최종합격": "합격", "탈락": "탈락",
}


def _stage_id_column_exists(db: Session) -> bool:
    result = db.execute(text("PRAGMA table_info(stage_histories)")).fetchall()
    return any(row[1] == "stage_id" for row in result)


def _old_stage_column_exists(db: Session) -> bool:
    result = db.execute(text("PRAGMA table_info(applications)")).fetchall()
    return any(row[1] == "current_stage" for row in result)


def run_migration(db: Session) -> None:
    """Idempotent: skips if stage_id column already exists on stage_histories."""
    if _stage_id_column_exists(db):
        return  # Already migrated

    print("[migration] Starting flexible-stages migration...")

    # 1. Add new columns to applications (if not present)
    apps_cols = [r[1] for r in db.execute(text("PRAGMA table_info(applications)")).fetchall()]
    if "current_stage_id" not in apps_cols:
        db.execute(text("ALTER TABLE applications ADD COLUMN current_stage_id INTEGER"))
    if "status" not in apps_cols:
        db.execute(text("ALTER TABLE applications ADD COLUMN status TEXT DEFAULT '진행중'"))
    if "rejection_reason" not in apps_cols:
        db.execute(text("ALTER TABLE applications ADD COLUMN rejection_reason TEXT"))

    # 2. Add stage_id to stage_histories
    db.execute(text(
        "ALTER TABLE stage_histories ADD COLUMN stage_id INTEGER "
        "REFERENCES application_stages(id) ON DELETE CASCADE"
    ))
    db.commit()

    # 3. For each application, create default stages and set current_stage_id / status
    applications = db.query(Application).all()
    for app in applications:
        old_stage_row = db.execute(
            text("SELECT current_stage FROM applications WHERE id = :id"), {"id": app.id}
        ).fetchone()
        old_stage = old_stage_row[0] if old_stage_row else "서류준비"

        # Create 4 default stages
        created_stages = []
        for i, name in enumerate(DEFAULT_STAGES, start=1):
            stage = ApplicationStage(application_id=app.id, name=name, order=i)
            db.add(stage)
            created_stages.append(stage)
        db.flush()

        # Set status and current_stage_id
        new_status = _STATUS_MAP.get(old_stage, "진행중")
        stage_index = _STAGE_MAP.get(old_stage, 0)
        db.execute(text(
            "UPDATE applications SET status = :status, current_stage_id = :stage_id WHERE id = :id"
        ), {"status": new_status, "stage_id": created_stages[stage_index].id, "id": app.id})

        # 4. Migrate stage_histories for this application
        old_histories = db.execute(
            text("SELECT id, stage FROM stage_histories WHERE application_id = :id"),
            {"id": app.id}
        ).fetchall()
        for h_id, h_stage in old_histories:
            idx = _STAGE_MAP.get(h_stage, 0)
            mapped_stage_id = created_stages[idx].id
            db.execute(
                text("UPDATE stage_histories SET stage_id = :sid WHERE id = :hid"),
                {"sid": mapped_stage_id, "hid": h_id}
            )

    db.commit()
    print("[migration] Done.")
