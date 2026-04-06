from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])


@router.delete("/reset")
def reset_all_data(db: Session = Depends(get_db)):
    db.execute(text("UPDATE applications SET current_stage_id = NULL"))
    db.execute(text("DELETE FROM stage_histories"))
    db.execute(text("DELETE FROM application_stages"))
    db.execute(text("DELETE FROM applications"))
    db.commit()
    db.expire_all()
    return {"ok": True}
