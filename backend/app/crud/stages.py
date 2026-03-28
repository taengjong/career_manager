# backend/app/crud/stages.py
from sqlalchemy.orm import Session
from app.models.application import Application, DEFAULT_STAGES
from app.models.application_stage import ApplicationStage
from app.models.stage_history import StageHistory


def create_default_stages(db: Session, application_id: int) -> list[ApplicationStage]:
    stages = []
    for i, name in enumerate(DEFAULT_STAGES, start=1):
        s = ApplicationStage(application_id=application_id, name=name, order=i)
        db.add(s)
        stages.append(s)
    db.flush()
    return stages


def list_stages(db: Session, application_id: int) -> list[ApplicationStage]:
    return (
        db.query(ApplicationStage)
        .filter(ApplicationStage.application_id == application_id)
        .order_by(ApplicationStage.order)
        .all()
    )


def add_stage(db: Session, application_id: int, name: str) -> list[ApplicationStage]:
    existing = list_stages(db, application_id)
    max_order = max((s.order for s in existing), default=0)
    new_stage = ApplicationStage(application_id=application_id, name=name, order=max_order + 1)
    db.add(new_stage)
    db.commit()
    return list_stages(db, application_id)


def rename_stage(db: Session, stage_id: int, name: str) -> list[ApplicationStage]:
    stage = db.query(ApplicationStage).filter(ApplicationStage.id == stage_id).first()
    if not stage:
        raise ValueError("Stage not found")
    stage.name = name
    db.commit()
    return list_stages(db, stage.application_id)


def reorder_stages(db: Session, application_id: int, stage_ids: list[int]) -> list[ApplicationStage]:
    existing = list_stages(db, application_id)
    existing_ids = {s.id for s in existing}
    if set(stage_ids) != existing_ids:
        raise ValueError("모든 단계를 포함해야 합니다")
    stage_map = {s.id: s for s in existing}
    # Set temporary negative orders to avoid UNIQUE constraint conflicts during reorder
    for i, sid in enumerate(stage_ids, start=1):
        stage_map[sid].order = -(i)
    db.flush()
    # Now set the final positive orders
    for new_order, sid in enumerate(stage_ids, start=1):
        stage_map[sid].order = new_order
    db.commit()
    return list_stages(db, application_id)


def update_stage_notes(db: Session, application_id: int, stage_id: int, notes: str) -> ApplicationStage:
    stage = (
        db.query(ApplicationStage)
        .filter(ApplicationStage.id == stage_id, ApplicationStage.application_id == application_id)
        .first()
    )
    if not stage:
        raise ValueError("Stage not found")
    stage.notes = notes
    db.commit()
    db.refresh(stage)
    return stage


def delete_stage(db: Session, application_id: int, stage_id: int) -> list[ApplicationStage]:
    app = db.query(Application).filter(Application.id == application_id).first()
    if app and app.current_stage_id == stage_id:
        raise ValueError("현재 진행 중인 단계는 삭제할 수 없습니다")
    has_history = db.query(StageHistory).filter(StageHistory.stage_id == stage_id).first()
    if has_history:
        raise ValueError("이력이 있는 단계는 삭제할 수 없습니다")
    stage = db.query(ApplicationStage).filter(ApplicationStage.id == stage_id).first()
    if stage:
        db.delete(stage)
        db.commit()
    return list_stages(db, application_id)
