from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
import app.models  # noqa: F401
from app.routers import applications, dashboard

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Career Manager API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(applications.router)
app.include_router(dashboard.router)


@app.get("/health")
def health():
    return {"status": "ok"}
