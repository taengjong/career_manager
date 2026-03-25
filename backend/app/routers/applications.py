from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.application import ApplicationCreate, ApplicationUpdate, ApplicationDetail, NotesUpdate
from app.schemas.stage_history import StageTransition
import app.crud.applications as crud

router = APIRouter(prefix="/api/v1/applications", tags=["applications"])


@router.get("", response_model=list[ApplicationDetail])
def list_applications(stage: str | None = None, search: str | None = None, db: Session = Depends(get_db)):
    return crud.get_applications(db, stage=stage, search=search)


@router.post("", response_model=ApplicationDetail)
def create_application(data: ApplicationCreate, db: Session = Depends(get_db)):
    return crud.create_application(db, data)


@router.get("/{app_id}", response_model=ApplicationDetail)
def get_application(app_id: int, db: Session = Depends(get_db)):
    app = crud.get_application(db, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app


@router.put("/{app_id}", response_model=ApplicationDetail)
def update_application(app_id: int, data: ApplicationUpdate, db: Session = Depends(get_db)):
    app = crud.update_application(db, app_id, data)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app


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
    return app


@router.put("/{app_id}/notes", response_model=ApplicationDetail)
def update_notes(app_id: int, data: NotesUpdate, db: Session = Depends(get_db)):
    app = crud.update_notes(db, app_id, data.notes_markdown)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app
