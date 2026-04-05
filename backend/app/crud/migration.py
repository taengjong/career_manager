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


def _old_stage_col_in_histories(db: Session) -> bool:
    result = db.execute(text("PRAGMA table_info(stage_histories)")).fetchall()
    return any(row[1] == "stage" for row in result)


def _drop_old_stage_columns(db: Session) -> None:
    """Remove old TEXT stage columns now that FK-based columns are in place."""
    if _old_stage_col_in_histories(db):
        db.execute(text("ALTER TABLE stage_histories DROP COLUMN stage"))
    apps_cols = [r[1] for r in db.execute(text("PRAGMA table_info(applications)")).fetchall()]
    if "current_stage" in apps_cols:
        db.execute(text("ALTER TABLE applications DROP COLUMN current_stage"))
    db.commit()


def _run_notes_migration(db: Session) -> None:
    """Idempotent: rename notes_markdown→notes on applications, add notes to application_stages."""
    apps_cols = [r[1] for r in db.execute(text("PRAGMA table_info(applications)")).fetchall()]
    stages_cols = [r[1] for r in db.execute(text("PRAGMA table_info(application_stages)")).fetchall()]

    if "notes_markdown" in apps_cols:
        if "notes" not in apps_cols:
            db.execute(text("ALTER TABLE applications ADD COLUMN notes TEXT"))
            db.execute(text("UPDATE applications SET notes = notes_markdown"))
        db.execute(text("ALTER TABLE applications DROP COLUMN notes_markdown"))

    if "notes" not in stages_cols:
        db.execute(text("ALTER TABLE application_stages ADD COLUMN notes TEXT"))

    db.commit()


def _run_deadline_date_migration(db: Session) -> None:
    """Idempotent: add deadline_date column to applications if missing."""
    apps_cols = [r[1] for r in db.execute(text("PRAGMA table_info(applications)")).fetchall()]
    if "deadline_date" not in apps_cols:
        db.execute(text("ALTER TABLE applications ADD COLUMN deadline_date DATE"))
        db.commit()


def run_migration(db: Session) -> None:
    """Idempotent: skips data migration if stage_id already exists, but always cleans up old columns."""
    if _stage_id_column_exists(db):
        # Data already migrated — but old TEXT columns may still exist if migration was interrupted
        _drop_old_stage_columns(db)
        _run_notes_migration(db)
        _run_deadline_date_migration(db)
        return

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

    # 5. Drop old TEXT columns now that all data is in FK columns
    _drop_old_stage_columns(db)

    _run_notes_migration(db)
    _run_deadline_date_migration(db)
    print("[migration] Done.")
