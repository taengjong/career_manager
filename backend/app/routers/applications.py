# backend/app/routers/applications.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.application import (
    ApplicationCreate, ApplicationUpdate, ApplicationOut,
    ApplicationDetail, NotesUpdate, StatusUpdate
)
from app.schemas.application_stage import StageCreate, StageRename, StageReorder, ApplicationStageOut, StageNotesUpdate
from app.schemas.stage_history import StageTransition
import app.crud.applications as crud
import app.crud.stages as stage_crud

router = APIRouter(prefix="/api/v1/applications", tags=["applications"])


def _to_out(app) -> dict:
    """Build ApplicationOut dict including computed current_stage_name."""
    return {
        **{c.name: getattr(app, c.name) for c in app.__table__.columns},
        "current_stage_name": app.current_stage.name if app.current_stage else None,
    }


def _to_detail(app) -> dict:
    base = _to_out(app)
    base["stages"] = [
        {"id": s.id, "application_id": s.application_id, "name": s.name,
         "order": s.order, "notes": s.notes, "created_at": s.created_at}
        for s in app.stages
    ]
    stage_name_map = {s.id: s.name for s in app.stages}
    base["stage_histories"] = [
        {"id": h.id, "stage_id": h.stage_id,
         "stage_name": stage_name_map.get(h.stage_id, "(삭제된 단계)"),
         "entered_at": h.entered_at, "memo": h.memo, "created_at": h.created_at}
        for h in sorted(app.stage_histories, key=lambda h: h.created_at)
    ]
    return base


@router.get("", response_model=list[ApplicationOut])
def list_applications(status: str | None = None, search: str | None = None, db: Session = Depends(get_db)):
    apps = crud.get_applications(db, status=status, search=search)
    return [_to_out(a) for a in apps]


@router.post("", response_model=ApplicationDetail)
def create_application(data: ApplicationCreate, db: Session = Depends(get_db)):
    app = crud.create_application(db, data)
    return _to_detail(app)


@router.get("/{app_id}", response_model=ApplicationDetail)
def get_application(app_id: int, db: Session = Depends(get_db)):
    app = crud.get_application(db, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return _to_detail(app)


@router.put("/{app_id}", response_model=ApplicationDetail)
def update_application(app_id: int, data: ApplicationUpdate, db: Session = Depends(get_db)):
    app = crud.update_application(db, app_id, data)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return _to_detail(app)


@router.delete("/{app_id}")
def delete_application(app_id: int, db: Session = Depends(get_db)):
    if not crud.delete_application(db, app_id):
        raise HTTPException(status_code=404, detail="Application not found")
    return {"message": "deleted"}


@router.patch("/{app_id}/stage", response_model=ApplicationDetail)
def transition_stage(app_id: int, data: StageTransition, db: Session = Depends(get_db)):
    app = crud.transition_stage(db, app_id, data)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return _to_detail(app)


@router.patch("/{app_id}/status", response_model=ApplicationDetail)
def update_status(app_id: int, data: StatusUpdate, db: Session = Depends(get_db)):
    try:
        app = crud.update_status(db, app_id, data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return _to_detail(app)


@router.put("/{app_id}/notes", response_model=ApplicationDetail)
def update_notes(app_id: int, data: NotesUpdate, db: Session = Depends(get_db)):
    app = crud.update_notes(db, app_id, data.notes)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return _to_detail(app)


# --- Stage sub-resource ---

@router.get("/{app_id}/stages", response_model=list[ApplicationStageOut])
def list_stages(app_id: int, db: Session = Depends(get_db)):
    return stage_crud.list_stages(db, app_id)


@router.post("/{app_id}/stages", response_model=list[ApplicationStageOut])
def add_stage(app_id: int, data: StageCreate, db: Session = Depends(get_db)):
    if not data.name.strip():
        raise HTTPException(status_code=400, detail="단계 이름을 입력해주세요")
    return stage_crud.add_stage(db, app_id, data.name.strip())


@router.put("/{app_id}/stages", response_model=list[ApplicationStageOut])
def reorder_stages(app_id: int, data: StageReorder, db: Session = Depends(get_db)):
    try:
        return stage_crud.reorder_stages(db, app_id, data.stage_ids)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{app_id}/stages/{stage_id}", response_model=list[ApplicationStageOut])
def rename_stage(app_id: int, stage_id: int, data: StageRename, db: Session = Depends(get_db)):
    if not data.name.strip():
        raise HTTPException(status_code=400, detail="단계 이름을 입력해주세요")
    try:
        return stage_crud.rename_stage(db, stage_id, data.name.strip())
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.delete("/{app_id}/stages/{stage_id}", response_model=list[ApplicationStageOut])
def delete_stage(app_id: int, stage_id: int, db: Session = Depends(get_db)):
    try:
        return stage_crud.delete_stage(db, app_id, stage_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/{app_id}/stages/{stage_id}/notes", response_model=ApplicationStageOut)
def update_stage_notes(app_id: int, stage_id: int, data: StageNotesUpdate, db: Session = Depends(get_db)):
    try:
        stage = stage_crud.update_stage_notes(db, app_id, stage_id, data.notes)
    except ValueError:
        raise HTTPException(status_code=404, detail="Stage not found")
    return stage
