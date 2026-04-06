# backend/app/main.py
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base, SessionLocal
import app.models  # noqa: F401
from app.routers import applications, dashboard, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Runs once on startup — idempotent, safe to call every time
    from app.crud.migration import run_migration
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        run_migration(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Career Manager API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(applications.router)
app.include_router(dashboard.router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {"status": "ok"}
