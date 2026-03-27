# Flexible Stages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fixed 6-stage system with per-application dynamic stages, a separate 진행중/합격/탈락 status, and a modal-based stage editor.

**Architecture:** Add an `application_stages` table owned by each application, replace `current_stage` TEXT with `current_stage_id` FK + `status` column on `applications`, and replace `stage` TEXT on `stage_histories` with `stage_id` FK. A one-time migration runs on startup to convert existing data. The frontend gains a `StageEditModal`, a `RejectionModal`, and updated kanban (3 fixed columns) and table views.

**Tech Stack:** FastAPI, SQLAlchemy 2.x (mapped_column), SQLite, pytest; React 18, TypeScript, Zustand, @dnd-kit/core + @dnd-kit/sortable, Tailwind CSS, react-hot-toast, @headlessui/react

---

## File Map

### New Files
- `backend/app/models/application_stage.py` — `ApplicationStage` SQLAlchemy model
- `backend/app/schemas/application_stage.py` — Pydantic schemas for stage CRUD
- `backend/app/crud/stages.py` — Stage CRUD functions (list, create, bulk-reorder, rename, delete)
- `backend/app/crud/migration.py` — One-time migration from old schema to new
- `backend/tests/test_stages.py` — Tests for stage management endpoints
- `frontend/src/components/kanban/RejectionModal.tsx` — Modal for rejection reason input
- `frontend/src/components/applications/StageEditModal.tsx` — Modal for managing per-application stages

### Modified Files
- `backend/app/models/application.py` — Remove `STAGES`/`current_stage`, add `current_stage_id`, `status`, `rejection_reason`
- `backend/app/models/stage_history.py` — Replace `stage: str` with `stage_id: int` FK
- `backend/app/database.py` — Add `PRAGMA foreign_keys = ON` event listener
- `backend/app/schemas/application.py` — Update `ApplicationDetail`, `ApplicationUpdate`, add `StatusUpdate`
- `backend/app/schemas/stage_history.py` — Update `StageHistoryOut`, `StageTransition` (stage→stage_id)
- `backend/app/crud/applications.py` — Update `create_application`, `transition_stage`, `update_application`, `get_dashboard_stats`; add `update_status`
- `backend/app/routers/applications.py` — Add `/stages` sub-resource endpoints + `PATCH /{id}/status`
- `backend/app/main.py` — Call `run_migration()` on startup
- `backend/tests/test_applications.py` — Update existing tests for new schema
- `backend/tests/test_dashboard.py` — Update for `by_status` response shape
- `frontend/src/types/index.ts` — Add `ApplicationStage`, `ApplicationStatus`; update `Application`, `DashboardStats`
- `frontend/src/api/applications.ts` — Add stage management + status API calls
- `frontend/src/store/applicationStore.ts` — Add `updateStatus`, update `transitionStage` signature
- `frontend/src/components/kanban/KanbanBoard.tsx` — 3 fixed columns, new drag logic
- `frontend/src/components/kanban/KanbanCard.tsx` — Add `current_stage_name` badge
- `frontend/src/components/applications/StageBadge.tsx` — Switch to status-based coloring
- `frontend/src/components/applications/StageTimeline.tsx` — Use dynamic `stages` array
- `frontend/src/components/applications/ApplicationForm.tsx` — Add `status` dropdown (edit mode only)
- `frontend/src/components/dashboard/StatsCards.tsx` — Show `by_status` instead of `by_stage`
- `frontend/src/components/table/ApplicationTable.tsx` — Add current stage + status columns, update filter
- `frontend/src/pages/ApplicationDetailPage.tsx` — Wire in `StageEditModal`, update header badge

---

## Task 1: ApplicationStage Model + DB Schema Changes

**Files:**
- Create: `backend/app/models/application_stage.py`
- Modify: `backend/app/models/application.py`
- Modify: `backend/app/models/stage_history.py`
- Modify: `backend/app/database.py`

- [ ] **Step 1: Create ApplicationStage model**

```python
# backend/app/models/application_stage.py
from datetime import datetime
from sqlalchemy import String, Integer, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class ApplicationStage(Base):
    __tablename__ = "application_stages"
    __table_args__ = (UniqueConstraint("application_id", "order", name="uq_app_stage_order"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    application: Mapped["Application"] = relationship("Application", back_populates="stages")
    stage_histories: Mapped[list["StageHistory"]] = relationship(
        "StageHistory", back_populates="stage_ref"
    )
```

- [ ] **Step 2: Update Application model**

Replace `current_stage` with `current_stage_id`, `status`, `rejection_reason`:

```python
# backend/app/models/application.py
from datetime import datetime, date
from sqlalchemy import String, Text, Date, DateTime, Integer, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

APPLICATION_STATUSES = ["진행중", "합격", "탈락"]
DEFAULT_STAGES = ["서류", "1차 면접", "2차 면접", "입사 준비"]


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    company_name: Mapped[str] = mapped_column(String)
    position: Mapped[str] = mapped_column(String)
    apply_date: Mapped[date] = mapped_column(Date)
    current_stage_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("application_stages.id", use_alter=True, name="fk_current_stage"), nullable=True
    )
    status: Mapped[str] = mapped_column(String, default="진행중", nullable=False)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    job_url: Mapped[str | None] = mapped_column(Text)
    notes_markdown: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    stages: Mapped[list["ApplicationStage"]] = relationship(
        "ApplicationStage",
        back_populates="application",
        cascade="all, delete-orphan",
        foreign_keys="ApplicationStage.application_id",
        order_by="ApplicationStage.order",
    )
    current_stage: Mapped["ApplicationStage | None"] = relationship(
        "ApplicationStage",
        foreign_keys=[current_stage_id],
        primaryjoin="Application.current_stage_id == ApplicationStage.id",
    )
    stage_histories: Mapped[list["StageHistory"]] = relationship(
        "StageHistory", back_populates="application", cascade="all, delete-orphan"
    )
```

- [ ] **Step 3: Update StageHistory model**

Replace `stage: str` with `stage_id: int` FK:

```python
# backend/app/models/stage_history.py
from datetime import datetime, date
from sqlalchemy import Text, Date, DateTime, Integer, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class StageHistory(Base):
    __tablename__ = "stage_histories"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), nullable=False
    )
    stage_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("application_stages.id", ondelete="CASCADE"), nullable=False
    )
    entered_at: Mapped[date] = mapped_column(Date, nullable=False)
    memo: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    application: Mapped["Application"] = relationship("Application", back_populates="stage_histories")
    stage_ref: Mapped["ApplicationStage"] = relationship("ApplicationStage", back_populates="stage_histories")
```

- [ ] **Step 4: Add FK enforcement to database.py**

```python
# backend/app/database.py
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, DeclarativeBase

SQLALCHEMY_DATABASE_URL = "sqlite:///./career.db"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)

@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 5: Write test that new models import without error**

```python
# backend/tests/test_stages.py  (create this file)
def test_models_import():
    from app.models.application_stage import ApplicationStage
    from app.models.application import Application, APPLICATION_STATUSES, DEFAULT_STAGES
    from app.models.stage_history import StageHistory
    assert APPLICATION_STATUSES == ["진행중", "합격", "탈락"]
    assert DEFAULT_STAGES == ["서류", "1차 면접", "2차 면접", "입사 준비"]
```

Run: `cd backend && python -m pytest tests/test_stages.py::test_models_import -v`
Expected: PASS

- [ ] **Step 6: Verify existing tests still parse (they will fail on schema mismatches — that's OK)**

Run: `cd backend && python -m pytest tests/ --collect-only 2>&1 | head -30`
Expected: Collection succeeds (no import errors). Test failures are expected.

- [ ] **Step 7: Commit**

```bash
git add backend/app/models/application_stage.py backend/app/models/application.py backend/app/models/stage_history.py backend/app/database.py backend/tests/test_stages.py
git commit -m "feat: add ApplicationStage model and update DB schema"
```

---

## Task 2: Migration Function

**Files:**
- Create: `backend/app/crud/migration.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Write failing test for migration**

Note: The migration test cannot insert a row with the old `current_stage` TEXT column because Task 1 already replaced it with `current_stage_id`. Instead, test the idempotency contract — which is the critical migration behavior.

```python
# backend/tests/test_stages.py — append to existing file
from app.crud.migration import run_migration

def test_migration_no_op_on_new_schema(db):
    """run_migration() is a no-op when stage_id column already exists (new schema)."""
    from app.models.application_stage import ApplicationStage
    from app.crud.applications import create_application
    from app.schemas.application import ApplicationCreate

    create_application(db, ApplicationCreate(
        company_name="카카오", position="백엔드", apply_date="2026-01-01"
    ))
    count_before = db.query(ApplicationStage).count()

    # On a freshly-created DB (new schema), migration should detect stage_id column
    # and return immediately without adding any stages
    run_migration(db)

    assert db.query(ApplicationStage).count() == count_before


def test_migration_called_twice_is_safe(db):
    """run_migration() can be called any number of times without error."""
    run_migration(db)
    run_migration(db)  # must not raise
```

Run: `cd backend && python -m pytest tests/test_stages.py::test_migration_no_op_on_new_schema tests/test_stages.py::test_migration_called_twice_is_safe -v`
Expected: FAIL (migration module doesn't exist yet)

- [ ] **Step 2: Implement migration**

```python
# backend/app/crud/migration.py
from sqlalchemy.orm import Session
from sqlalchemy import text, inspect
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
```

- [ ] **Step 3: Run migration tests**

Run: `cd backend && python -m pytest tests/test_stages.py::test_migration_no_op_on_new_schema tests/test_stages.py::test_migration_called_twice_is_safe -v`
Expected: PASS

- [ ] **Step 4: Update conftest.py to prevent migration from touching production DB**

The migration calls `run_migration(SessionLocal())` which binds to the production engine, not the test engine. Also add FK pragma to the test engine.

```python
# backend/tests/conftest.py — full replacement
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base, get_db
from app.main import app
from unittest.mock import patch

SQLALCHEMY_TEST_URL = "sqlite:///:memory:"

engine_test = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

@event.listens_for(engine_test, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


@pytest.fixture(autouse=True)
def setup_db():
    # Patch run_migration so app startup never touches the production DB
    with patch("app.main.run_migration"):
        Base.metadata.create_all(bind=engine_test)
        yield
        Base.metadata.drop_all(bind=engine_test)


@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
```

- [ ] **Step 4b: Update main.py to call migration via lifespan (not import-time)**

Using FastAPI's `lifespan` keeps the migration out of module-level code, so tests can import `app.main` without triggering it. Replace `backend/app/main.py` with:

```python
# backend/app/main.py
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base, SessionLocal
import app.models  # noqa: F401
from app.routers import applications, dashboard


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


@app.get("/health")
def health():
    return {"status": "ok"}
```

Also update `conftest.py` to call `create_all` directly (the lifespan no longer runs in tests by default when using `TestClient`). Remove the `patch("app.main.run_migration")` since migration no longer runs at import time:

```python
# backend/tests/conftest.py — full replacement
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base, get_db, engine as prod_engine
from app.main import app

SQLALCHEMY_TEST_URL = "sqlite:///:memory:"

engine_test = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

@event.listens_for(engine_test, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine_test)
    yield
    Base.metadata.drop_all(bind=engine_test)


@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    # use_lifespan=False prevents the FastAPI lifespan (migration) from running during tests
    with TestClient(app, raise_server_exceptions=True, use_lifespan=False) as c:
        yield c
    app.dependency_overrides.clear()
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/crud/migration.py backend/app/main.py backend/tests/test_stages.py
git commit -m "feat: add startup migration for flexible stages"
```

---

## Task 3: Backend Schemas

**Files:**
- Create: `backend/app/schemas/application_stage.py`
- Modify: `backend/app/schemas/application.py`
- Modify: `backend/app/schemas/stage_history.py`

- [ ] **Step 1: Create ApplicationStage schemas**

```python
# backend/app/schemas/application_stage.py
from datetime import datetime
from pydantic import BaseModel


class ApplicationStageOut(BaseModel):
    id: int
    application_id: int
    name: str
    order: int
    created_at: datetime

    model_config = {"from_attributes": True}


class StageCreate(BaseModel):
    name: str


class StageRename(BaseModel):
    name: str


class StageReorder(BaseModel):
    stage_ids: list[int]
```

- [ ] **Step 2: Update Application schemas**

```python
# backend/app/schemas/application.py
from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel
from app.schemas.stage_history import StageHistoryOut
from app.schemas.application_stage import ApplicationStageOut


class ApplicationCreate(BaseModel):
    company_name: str
    position: str
    apply_date: date
    job_url: str | None = None


class ApplicationUpdate(BaseModel):
    company_name: str | None = None
    position: str | None = None
    apply_date: date | None = None
    job_url: str | None = None
    status: str | None = None
    rejection_reason: str | None = None


class StatusUpdate(BaseModel):
    status: Literal["합격", "탈락"]
    rejection_reason: str | None = None


class ApplicationOut(BaseModel):
    """Used in list endpoints — no stages list."""
    id: int
    company_name: str
    position: str
    apply_date: date
    current_stage_id: int | None
    current_stage_name: str | None
    status: str
    rejection_reason: str | None
    job_url: str | None
    notes_markdown: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ApplicationDetail(ApplicationOut):
    """Used in detail endpoint — includes stages list and history."""
    stages: list[ApplicationStageOut] = []
    stage_histories: list[StageHistoryOut] = []


class NotesUpdate(BaseModel):
    notes_markdown: str
```

- [ ] **Step 3: Update StageHistory schemas**

```python
# backend/app/schemas/stage_history.py
from datetime import date, datetime
from pydantic import BaseModel


class StageHistoryOut(BaseModel):
    id: int
    stage_id: int
    stage_name: str | None = None  # populated by JOIN in CRUD
    entered_at: date
    memo: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class StageTransition(BaseModel):
    stage_id: int
    entered_at: date
    memo: str | None = None
```

- [ ] **Step 4: Write schema import test**

```python
# backend/tests/test_stages.py — append
def test_schemas_import():
    from app.schemas.application_stage import ApplicationStageOut, StageCreate, StageRename, StageReorder
    from app.schemas.application import ApplicationOut, ApplicationDetail, StatusUpdate
    from app.schemas.stage_history import StageHistoryOut, StageTransition
    s = StageCreate(name="코딩테스트")
    assert s.name == "코딩테스트"
    su = StatusUpdate(status="탈락", rejection_reason="서류 탈락")
    assert su.status == "탈락"
```

Run: `cd backend && python -m pytest tests/test_stages.py::test_schemas_import -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/app/schemas/application_stage.py backend/app/schemas/application.py backend/app/schemas/stage_history.py backend/tests/test_stages.py
git commit -m "feat: update schemas for flexible stages"
```

---

## Task 4: Stage CRUD

**Files:**
- Create: `backend/app/crud/stages.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_stages.py — append

import pytest
from app.crud import stages as stage_crud
from app.models.application import Application
from app.models.application_stage import ApplicationStage


def _make_app(db):
    from datetime import date
    app = Application(
        company_name="테스트", position="백엔드",
        apply_date=date(2026, 1, 1), status="진행중"
    )
    db.add(app)
    db.flush()
    stages = stage_crud.create_default_stages(db, app.id)
    app.current_stage_id = stages[0].id
    db.commit()
    db.refresh(app)
    return app


def test_list_stages(db):
    app = _make_app(db)
    result = stage_crud.list_stages(db, app.id)
    assert len(result) == 4
    assert result[0].name == "서류"
    assert result[0].order == 1


def test_add_stage(db):
    app = _make_app(db)
    result = stage_crud.add_stage(db, app.id, "코딩테스트")
    assert len(result) == 5
    new = next(s for s in result if s.name == "코딩테스트")
    assert new.order == 5


def test_rename_stage(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    result = stage_crud.rename_stage(db, stages[1].id, "기술 면접")
    assert any(s.name == "기술 면접" for s in result)


def test_reorder_stages(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    reversed_ids = [s.id for s in reversed(stages)]
    result = stage_crud.reorder_stages(db, app.id, reversed_ids)
    assert result[0].id == stages[-1].id
    assert result[0].order == 1


def test_delete_stage_not_current(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    last = stages[-1]
    result = stage_crud.delete_stage(db, app.id, last.id)
    assert len(result) == 3


def test_delete_current_stage_raises(db):
    app = _make_app(db)
    with pytest.raises(ValueError, match="현재 진행 중인 단계"):
        stage_crud.delete_stage(db, app.id, app.current_stage_id)


def test_reorder_with_missing_ids_raises(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    partial_ids = [s.id for s in stages[:2]]  # missing 2
    with pytest.raises(ValueError, match="모든 단계"):
        stage_crud.reorder_stages(db, app.id, partial_ids)
```

Run: `cd backend && python -m pytest tests/test_stages.py -k "test_list_stages or test_add_stage or test_rename_stage or test_reorder or test_delete" -v`
Expected: All FAIL (module doesn't exist)

- [ ] **Step 2: Implement stages CRUD**

```python
# backend/app/crud/stages.py
from sqlalchemy.orm import Session
from sqlalchemy import text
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
    # Validate all IDs belong to this application
    for sid in stage_ids:
        if sid not in existing_ids:
            raise ValueError(f"Stage {sid} does not belong to this application")
    stage_map = {s.id: s for s in existing}
    for new_order, sid in enumerate(stage_ids, start=1):
        stage_map[sid].order = new_order
    db.commit()
    return list_stages(db, application_id)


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
```

- [ ] **Step 3: Run stage CRUD tests**

Run: `cd backend && python -m pytest tests/test_stages.py -k "test_list_stages or test_add_stage or test_rename_stage or test_reorder or test_delete" -v`
Expected: All PASS

- [ ] **Step 4: Commit**

```bash
git add backend/app/crud/stages.py backend/tests/test_stages.py
git commit -m "feat: add stage CRUD functions"
```

---

## Task 5: Application CRUD Updates

**Files:**
- Modify: `backend/app/crud/applications.py`

- [ ] **Step 1: Write failing tests for new application behaviors**

```python
# backend/tests/test_stages.py — append

from app.crud.applications import create_application, transition_stage, update_status, get_dashboard_stats
from app.schemas.application import ApplicationCreate
from app.schemas.stage_history import StageTransition
from app.schemas.application import StatusUpdate


def test_create_application_generates_default_stages(db):
    data = ApplicationCreate(company_name="라인", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    assert len(app.stages) == 4
    assert app.stages[0].name == "서류"
    assert app.current_stage_id == app.stages[0].id
    assert app.status == "진행중"


def test_transition_stage_uses_stage_id(db):
    data = ApplicationCreate(company_name="네이버", position="프론트", apply_date="2026-03-01")
    app = create_application(db, data)
    second_stage = app.stages[1]
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=second_stage.id, entered_at="2026-03-10"
    ))
    assert updated.current_stage_id == second_stage.id


def test_update_status_to_탈락(db):
    data = ApplicationCreate(company_name="당근", position="iOS", apply_date="2026-03-01")
    app = create_application(db, data)
    updated = update_status(db, app.id, StatusUpdate(status="탈락", rejection_reason="서류 탈락"))
    assert updated.status == "탈락"
    assert updated.rejection_reason == "서류 탈락"
    assert updated.current_stage_id is not None  # stage preserved on rejection


def test_update_status_합격_to_탈락_is_allowed(db):
    """합격→탈락 is a permitted transition (only 합격/탈락→진행중 is blocked)."""
    data = ApplicationCreate(company_name="배민", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    update_status(db, app.id, StatusUpdate(status="합격"))
    # 합격→탈락 must NOT raise
    result = update_status(db, app.id, StatusUpdate(status="탈락", rejection_reason="처우 협의 결렬"))
    assert result.status == "탈락"


def test_patch_status_진행중_returns_422(client):
    """PATCH /status rejects '진행중' with 422 (Pydantic Literal validation)."""
    r = client.post("/api/v1/applications", json={
        "company_name": "쿠팡", "position": "BE", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    r2 = client.patch(f"/api/v1/applications/{app_id}/status", json={"status": "진행중"})
    assert r2.status_code == 422  # Pydantic rejects Literal["합격","탈락"] violation


def test_dashboard_by_status(db):
    data1 = ApplicationCreate(company_name="A", position="BE", apply_date="2026-03-01")
    data2 = ApplicationCreate(company_name="B", position="FE", apply_date="2026-03-01")
    app1 = create_application(db, data1)
    create_application(db, data2)
    update_status(db, app1.id, StatusUpdate(status="합격"))
    stats = get_dashboard_stats(db)
    assert "by_status" in stats
    assert stats["by_status"]["합격"] == 1
    assert stats["by_status"]["진행중"] == 1
```

Run: `cd backend && python -m pytest tests/test_stages.py -k "test_create_application or test_transition_stage or test_update_status or test_dashboard_by_status" -v`
Expected: All FAIL

- [ ] **Step 2: Update applications CRUD**

Replace `backend/app/crud/applications.py` with:

```python
# backend/app/crud/applications.py
from datetime import date, timedelta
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
    db.commit()
    db.refresh(application)
    return application


def update_status(db: Session, app_id: int, data: StatusUpdate) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    # Block 합격→진행중 and 탈락→진행중 (only via ApplicationUpdate / admin path)
    # 합격↔탈락 and 진행중→any are allowed here
    if application.status in ("합격", "탈락") and data.status not in ("합격", "탈락"):
        raise ValueError("역전환: 합격/탈락에서 진행중으로 변경하려면 수정 폼을 사용하세요")
    application.status = data.status
    if data.status == "탈락":
        application.rejection_reason = data.rejection_reason
    elif data.status == "합격":
        application.rejection_reason = None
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

    by_status = {s: 0 for s in APPLICATION_STATUSES}
    rows = db.query(Application.status, func.count()).group_by(Application.status).all()
    for status, count in rows:
        by_status[status] = count

    today = date.today()
    cutoff = today + timedelta(days=14)

    # upcoming_interviews: status=진행중 + current stage name contains '면접'
    interview_apps = (
        db.query(Application)
        .join(ApplicationStage, Application.current_stage_id == ApplicationStage.id)
        .filter(Application.status == "진행중")
        .filter(ApplicationStage.name.like("%면접%"))
        .all()
    )
    upcoming = []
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
            "action": f"{h.stage_ref.name} 단계로 이동",
            "timestamp": h.created_at.isoformat(),
        }
        for h in recent_histories
    ]

    return {
        "total": total,
        "by_status": by_status,
        "upcoming_interviews": upcoming,
        "recent_activity": recent_activity,
    }
```

- [ ] **Step 3: Run application CRUD tests**

Run: `cd backend && python -m pytest tests/test_stages.py -k "test_create_application or test_transition_stage or test_update_status or test_dashboard_by_status" -v`
Expected: All PASS

- [ ] **Step 4: Commit**

```bash
git add backend/app/crud/applications.py backend/tests/test_stages.py
git commit -m "feat: update application CRUD for flexible stages"
```

---

## Task 6: Router Updates

**Files:**
- Modify: `backend/app/routers/applications.py`

- [ ] **Step 1: Write failing router tests**

```python
# backend/tests/test_stages.py — append

def test_get_application_detail_includes_stages(client):
    # Create via API
    r = client.post("/api/v1/applications", json={
        "company_name": "카카오", "position": "백엔드", "apply_date": "2026-03-01"
    })
    assert r.status_code == 200
    app_id = r.json()["id"]

    r2 = client.get(f"/api/v1/applications/{app_id}")
    body = r2.json()
    assert "stages" in body
    assert len(body["stages"]) == 4
    assert body["stages"][0]["name"] == "서류"
    assert body["status"] == "진행중"
    assert body["current_stage_name"] == "서류"


def test_add_stage_endpoint(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "네이버", "position": "FE", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    r2 = client.post(f"/api/v1/applications/{app_id}/stages", json={"name": "코딩테스트"})
    assert r2.status_code == 200
    names = [s["name"] for s in r2.json()]
    assert "코딩테스트" in names


def test_patch_status_endpoint(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "토스", "position": "BE", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    r2 = client.patch(f"/api/v1/applications/{app_id}/status", json={
        "status": "탈락", "rejection_reason": "서류 탈락"
    })
    assert r2.status_code == 200
    assert r2.json()["status"] == "탈락"
    assert r2.json()["rejection_reason"] == "서류 탈락"


def test_patch_stage_uses_stage_id(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "배민", "position": "iOS", "apply_date": "2026-03-01"
    })
    body = r.json()
    app_id = body["id"]
    stages = client.get(f"/api/v1/applications/{app_id}").json()["stages"]
    second_stage_id = stages[1]["id"]
    r2 = client.patch(f"/api/v1/applications/{app_id}/stage", json={
        "stage_id": second_stage_id, "entered_at": "2026-03-10"
    })
    assert r2.status_code == 200
    assert r2.json()["current_stage_id"] == second_stage_id
```

Run: `cd backend && python -m pytest tests/test_stages.py -k "test_get_application_detail or test_add_stage_endpoint or test_patch_status or test_patch_stage_uses" -v`
Expected: All FAIL

- [ ] **Step 2: Rewrite applications router**

```python
# backend/app/routers/applications.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.schemas.application import (
    ApplicationCreate, ApplicationUpdate, ApplicationOut,
    ApplicationDetail, NotesUpdate, StatusUpdate
)
from app.schemas.application_stage import StageCreate, StageRename, StageReorder, ApplicationStageOut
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
         "order": s.order, "created_at": s.created_at}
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
    app = crud.update_notes(db, app_id, data.notes_markdown)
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
```

- [ ] **Step 3: Run router tests**

Run: `cd backend && python -m pytest tests/test_stages.py -k "test_get_application_detail or test_add_stage_endpoint or test_patch_status or test_patch_stage_uses" -v`
Expected: All PASS

- [ ] **Step 4: Run full backend test suite, fix any broken existing tests**

Run: `cd backend && python -m pytest tests/ -v`

For `tests/test_applications.py` failures: update the test fixtures that use `current_stage` (replace with `status`/`current_stage_name`) and `StageTransition(stage=...)` (replace with `stage_id=...`).

For `tests/test_dashboard.py` failures: update `by_stage` references to `by_status`.

Keep running until all tests pass.

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers/applications.py backend/tests/test_applications.py backend/tests/test_dashboard.py
git commit -m "feat: add stage and status endpoints, update existing tests"
```

---

## Task 7: Frontend Types + API Layer

**Files:**
- Modify: `frontend/src/types/index.ts`
- Modify: `frontend/src/api/applications.ts`

- [ ] **Step 1: Update types**

Replace `frontend/src/types/index.ts`:

```typescript
// frontend/src/types/index.ts

export type ApplicationStatus = "진행중" | "합격" | "탈락";
export const APPLICATION_STATUSES: ApplicationStatus[] = ["진행중", "합격", "탈락"];

export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  진행중: "bg-amber-100 text-amber-700",
  합격: "bg-green-100 text-green-700",
  탈락: "bg-red-100 text-red-700",
};

export interface ApplicationStage {
  id: number;
  application_id: number;
  name: string;
  order: number;
  created_at: string;
}

export interface StageHistory {
  id: number;
  stage_id: number;
  stage_name: string | null;
  entered_at: string;
  memo: string | null;
  created_at: string;
}

export interface Application {
  id: number;
  company_name: string;
  position: string;
  apply_date: string;
  current_stage_id: number | null;
  current_stage_name: string | null;
  status: ApplicationStatus;
  rejection_reason: string | null;
  job_url: string | null;
  notes_markdown: string | null;
  created_at: string;
  updated_at: string;
  // Only present in detail response
  stages?: ApplicationStage[];
  stage_histories?: StageHistory[];
}

export interface ApplicationCreate {
  company_name: string;
  position: string;
  apply_date: string;
  job_url?: string;
}

export interface ApplicationUpdate extends Partial<ApplicationCreate> {
  status?: ApplicationStatus;
  rejection_reason?: string | null;
}

export interface StageTransition {
  stage_id: number;
  entered_at: string;
  memo?: string;
}

export interface StatusUpdate {
  status: "합격" | "탈락";
  rejection_reason?: string | null;
}

export interface DashboardStats {
  total: number;
  by_status: Record<ApplicationStatus, number>;
  upcoming_interviews: {
    application_id: number;
    company_name: string;
    position: string;
    interview_date: string;
  }[];
  recent_activity: {
    application_id: number;
    company_name: string;
    action: string;
    timestamp: string;
  }[];
}
```

- [ ] **Step 2: Update API layer**

Replace `frontend/src/api/applications.ts`:

```typescript
// frontend/src/api/applications.ts
import client from "./client";
import type {
  Application, ApplicationCreate, ApplicationUpdate,
  StageTransition, StatusUpdate, DashboardStats, ApplicationStage
} from "../types";

export const api = {
  list: (params?: { status?: string; search?: string }) =>
    client.get<Application[]>("/applications", { params }).then((r) => r.data),

  get: (id: number) =>
    client.get<Application>(`/applications/${id}`).then((r) => r.data),

  create: (data: ApplicationCreate) =>
    client.post<Application>("/applications", data).then((r) => r.data),

  update: (id: number, data: ApplicationUpdate) =>
    client.put<Application>(`/applications/${id}`, data).then((r) => r.data),

  delete: (id: number) =>
    client.delete(`/applications/${id}`).then((r) => r.data),

  transition: (id: number, data: StageTransition) =>
    client.patch<Application>(`/applications/${id}/stage`, data).then((r) => r.data),

  updateStatus: (id: number, data: StatusUpdate) =>
    client.patch<Application>(`/applications/${id}/status`, data).then((r) => r.data),

  saveNotes: (id: number, notes_markdown: string) =>
    client.put<Application>(`/applications/${id}/notes`, { notes_markdown }).then((r) => r.data),

  dashboard: () =>
    client.get<DashboardStats>("/dashboard").then((r) => r.data),

  // Stage sub-resource
  listStages: (appId: number) =>
    client.get<ApplicationStage[]>(`/applications/${appId}/stages`).then((r) => r.data),

  addStage: (appId: number, name: string) =>
    client.post<ApplicationStage[]>(`/applications/${appId}/stages`, { name }).then((r) => r.data),

  renameStage: (appId: number, stageId: number, name: string) =>
    client.put<ApplicationStage[]>(`/applications/${appId}/stages/${stageId}`, { name }).then((r) => r.data),

  reorderStages: (appId: number, stageIds: number[]) =>
    client.put<ApplicationStage[]>(`/applications/${appId}/stages`, { stage_ids: stageIds }).then((r) => r.data),

  deleteStage: (appId: number, stageId: number) =>
    client.delete<ApplicationStage[]>(`/applications/${appId}/stages/${stageId}`).then((r) => r.data),
};
```

- [ ] **Step 3: Check TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | head -40`
Fix any type errors before proceeding.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/api/applications.ts
git commit -m "feat: update frontend types and API layer for flexible stages"
```

---

## Task 8: Zustand Store Update

**Files:**
- Modify: `frontend/src/store/applicationStore.ts`

- [ ] **Step 1: Update the store**

Replace `frontend/src/store/applicationStore.ts`:

```typescript
// frontend/src/store/applicationStore.ts
import { create } from "zustand";
import type { Application, ApplicationCreate, ApplicationUpdate, StageTransition, StatusUpdate, ApplicationStatus } from "../types";
import { api } from "../api/applications";

interface ApplicationStore {
  applications: Application[];
  isLoading: boolean;
  fetchApplications: (params?: { status?: string; search?: string }) => Promise<void>;
  createApplication: (data: ApplicationCreate) => Promise<Application>;
  updateApplication: (id: number, data: ApplicationUpdate) => Promise<void>;
  deleteApplication: (id: number) => Promise<void>;
  transitionStage: (id: number, data: StageTransition, stageName: string) => Promise<void>;
  updateStatus: (id: number, data: StatusUpdate) => Promise<void>;
  saveNotes: (id: number, notes_markdown: string) => Promise<void>;
}

export const useApplicationStore = create<ApplicationStore>((set, get) => ({
  applications: [],
  isLoading: false,

  fetchApplications: async (params) => {
    set({ isLoading: true });
    try {
      const applications = await api.list(params);
      set({ applications });
    } finally {
      set({ isLoading: false });
    }
  },

  createApplication: async (data) => {
    const newApp = await api.create(data);
    set((state) => ({ applications: [newApp, ...state.applications] }));
    return newApp;
  },

  updateApplication: async (id, data) => {
    const updated = await api.update(id, data);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },

  deleteApplication: async (id) => {
    await api.delete(id);
    set((state) => ({
      applications: state.applications.filter((a) => a.id !== id),
    }));
  },

  transitionStage: async (id, data, stageName) => {
    // Optimistic update
    set((state) => ({
      applications: state.applications.map((a) =>
        a.id === id
          ? { ...a, current_stage_id: data.stage_id, current_stage_name: stageName }
          : a
      ),
    }));
    try {
      const updated = await api.transition(id, data);
      set((state) => ({
        applications: state.applications.map((a) => (a.id === id ? updated : a)),
      }));
    } catch {
      get().fetchApplications();
    }
  },

  updateStatus: async (id, data) => {
    const updated = await api.updateStatus(id, data);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },

  saveNotes: async (id, notes_markdown) => {
    const updated = await api.saveNotes(id, notes_markdown);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },
}));
```

- [ ] **Step 2: Check TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | head -40`
Fix any errors — most will be in components that use the old `Stage` type or `current_stage` field.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/store/applicationStore.ts
git commit -m "feat: update Zustand store for flexible stages"
```

---

## Task 9: StageBadge + StatsCards (simple updates)

**Files:**
- Modify: `frontend/src/components/applications/StageBadge.tsx`
- Modify: `frontend/src/components/dashboard/StatsCards.tsx`

- [ ] **Step 1: Update StageBadge**

```tsx
// frontend/src/components/applications/StageBadge.tsx
import type { ApplicationStatus } from "../../types";
import { STATUS_COLORS } from "../../types";

interface Props {
  label: string;
  status?: ApplicationStatus;
  className?: string;
}

export default function StageBadge({ label, status, className = "" }: Props) {
  const colorClass = status ? STATUS_COLORS[status] : "bg-amber-100 text-amber-700";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colorClass} ${className}`}>
      {label}
    </span>
  );
}
```

- [ ] **Step 2: Update StatsCards**

```tsx
// frontend/src/components/dashboard/StatsCards.tsx
import type { DashboardStats, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES, STATUS_COLORS } from "../../types";

interface Props {
  stats: DashboardStats;
}

export default function StatsCards({ stats }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <p className="text-sm text-gray-500">전체 지원</p>
        <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {APPLICATION_STATUSES.map((status) => (
          <div key={status} className="bg-white rounded-xl border border-gray-200 p-3">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[status]}`}>
              {status}
            </span>
            <p className="text-xl font-semibold text-gray-900 mt-2">
              {stats.by_status[status] ?? 0}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Check TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | head -40`

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/applications/StageBadge.tsx frontend/src/components/dashboard/StatsCards.tsx
git commit -m "feat: update StageBadge and StatsCards for new status model"
```

---

## Task 10: KanbanBoard + KanbanCard + RejectionModal

**Files:**
- Create: `frontend/src/components/kanban/RejectionModal.tsx`
- Modify: `frontend/src/components/kanban/KanbanCard.tsx`
- Modify: `frontend/src/components/kanban/KanbanColumn.tsx`
- Modify: `frontend/src/components/kanban/KanbanBoard.tsx`

- [ ] **Step 1: Create RejectionModal**

```tsx
// frontend/src/components/kanban/RejectionModal.tsx
import { Fragment, useState } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";

interface Props {
  isOpen: boolean;
  companyName: string;
  onConfirm: (reason: string | null) => void;
  onCancel: () => void;
}

export default function RejectionModal({ isOpen, companyName, onConfirm, onCancel }: Props) {
  const [reason, setReason] = useState("");

  const handleConfirm = () => {
    onConfirm(reason.trim() || null);
    setReason("");
  };

  const handleCancel = () => {
    setReason("");
    onCancel();
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={handleCancel}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40" />
        </TransitionChild>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
            leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="w-full max-w-sm bg-white rounded-xl shadow-xl p-6">
              <DialogTitle className="text-base font-semibold text-gray-900 mb-1">
                탈락 처리
              </DialogTitle>
              <p className="text-sm text-gray-500 mb-4">{companyName} 지원을 탈락 처리합니다</p>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="탈락 사유 (선택)"
                rows={3}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none mb-4"
              />
              <div className="flex justify-end gap-3">
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  취소
                </button>
                <button
                  onClick={handleConfirm}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  탈락 처리
                </button>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  );
}
```

- [ ] **Step 2: Update KanbanCard to show stage badge**

```tsx
// frontend/src/components/kanban/KanbanCard.tsx
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  application: Application;
}

export default function KanbanCard({ application }: Props) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: application.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const stageLabel = application.status === "탈락" && application.current_stage_name
    ? `${application.current_stage_name}에서 탈락`
    : (application.current_stage_name ?? "—");

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-white rounded-lg p-3 shadow-sm border border-gray-100 cursor-grab hover:shadow-md transition-shadow"
      onClick={() => navigate(`/applications/${application.id}`)}
    >
      <p className="font-semibold text-gray-900 text-sm">{application.company_name}</p>
      <p className="text-xs text-gray-500 mt-0.5">{application.position}</p>
      <div className="flex items-center justify-between mt-2">
        <StageBadge label={stageLabel} status={application.status} />
        <p className="text-xs text-gray-400">
          {format(new Date(application.apply_date), "M/d", { locale: ko })}
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Update KanbanColumn to use status as column id**

Read `frontend/src/components/kanban/KanbanColumn.tsx` and update it to accept `status: ApplicationStatus` instead of `stage: Stage`. The column id used for DnD should be the status string ("진행중", "합격", "탈락").

```tsx
// frontend/src/components/kanban/KanbanColumn.tsx
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import KanbanCard from "./KanbanCard";

const COLUMN_STYLES: Record<ApplicationStatus, { header: string; bg: string }> = {
  진행중: { header: "text-blue-700", bg: "bg-blue-50" },
  합격: { header: "text-green-700", bg: "bg-green-50" },
  탈락: { header: "text-red-700", bg: "bg-red-50" },
};

interface Props {
  status: ApplicationStatus;
  applications: Application[];
}

export default function KanbanColumn({ status, applications }: Props) {
  const { setNodeRef } = useDroppable({ id: status });
  const { header, bg } = COLUMN_STYLES[status];

  return (
    <div className={`flex flex-col gap-2 min-w-[200px] w-64 rounded-xl p-3 ${bg}`}>
      <div className="flex items-center justify-between mb-1">
        <span className={`text-sm font-semibold ${header}`}>{status}</span>
        <span className="text-xs text-gray-400">{applications.length}</span>
      </div>
      <SortableContext items={applications.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex flex-col gap-2 min-h-[60px]">
          {applications.map((app) => (
            <KanbanCard key={app.id} application={app} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}
```

- [ ] **Step 4: Update KanbanBoard for 3-column logic**

```tsx
// frontend/src/components/kanban/KanbanBoard.tsx
import { useState } from "react";
import { DndContext, closestCorners, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES } from "../../types";
import KanbanColumn from "./KanbanColumn";
import RejectionModal from "./RejectionModal";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
}

export default function KanbanBoard({ applications }: Props) {
  const { updateStatus } = useApplicationStore();
  const [pendingRejection, setPendingRejection] = useState<Application | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const targetStatus = over.id as ApplicationStatus;
    if (!APPLICATION_STATUSES.includes(targetStatus)) return;

    const app = applications.find((a) => a.id === Number(active.id));
    if (!app || app.status === targetStatus) return;

    // Block reverse to 진행중
    if (targetStatus === "진행중") {
      toast.error("ApplicationForm에서 상태를 변경해주세요");
      return;
    }

    if (targetStatus === "탈락") {
      setPendingRejection(app);
      return;
    }

    // 합격
    try {
      await updateStatus(app.id, { status: "합격" });
      toast.success(`${app.company_name} → 합격`);
    } catch {
      toast.error("상태 변경에 실패했습니다");
    }
  };

  const handleRejectionConfirm = async (reason: string | null) => {
    if (!pendingRejection) return;
    const app = pendingRejection;
    setPendingRejection(null);
    try {
      await updateStatus(app.id, { status: "탈락", rejection_reason: reason });
      toast.success(`${app.company_name} → 탈락`);
    } catch {
      toast.error("상태 변경에 실패했습니다");
    }
  };

  const byStatus = APPLICATION_STATUSES.reduce<Record<ApplicationStatus, Application[]>>(
    (acc, status) => {
      acc[status] = applications.filter((a) => a.status === status);
      return acc;
    },
    {} as Record<ApplicationStatus, Application[]>
  );

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {APPLICATION_STATUSES.map((status) => (
            <KanbanColumn key={status} status={status} applications={byStatus[status]} />
          ))}
        </div>
      </DndContext>
      <RejectionModal
        isOpen={!!pendingRejection}
        companyName={pendingRejection?.company_name ?? ""}
        onConfirm={handleRejectionConfirm}
        onCancel={() => setPendingRejection(null)}
      />
    </>
  );
}
```

- [ ] **Step 5: Check TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | head -40`

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/kanban/
git commit -m "feat: update kanban for 3-column status model with RejectionModal"
```

---

## Task 11: StageTimeline + StageEditModal

**Files:**
- Create: `frontend/src/components/applications/StageEditModal.tsx`
- Modify: `frontend/src/components/applications/StageTimeline.tsx`

- [ ] **Step 1: Create StageEditModal**

```tsx
// frontend/src/components/applications/StageEditModal.tsx
import { Fragment, useState, useEffect } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import type { ApplicationStage } from "../../types";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface SortableStageRowProps {
  stage: ApplicationStage;
  isCurrentStage: boolean;
  hasHistory: boolean;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
}

function SortableStageRow({ stage, isCurrentStage, hasHistory, onRename, onDelete }: SortableStageRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(stage.name);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const canDelete = !isCurrentStage && !hasHistory;

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
      <span {...attributes} {...listeners} className="text-gray-300 cursor-grab text-lg select-none">⠿</span>
      {editing ? (
        <input
          autoFocus
          className="flex-1 text-sm border-b border-indigo-400 outline-none"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => { onRename(stage.id, name); setEditing(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") { onRename(stage.id, name); setEditing(false); } }}
        />
      ) : (
        <span
          className={`flex-1 text-sm ${isCurrentStage ? "font-semibold text-indigo-700" : "text-gray-700"} cursor-text`}
          onClick={() => setEditing(true)}
        >
          {stage.name}
          {isCurrentStage && <span className="ml-1 text-xs text-indigo-400">(현재)</span>}
        </span>
      )}
      <button
        onClick={() => canDelete && onDelete(stage.id)}
        disabled={!canDelete}
        className={`text-xs px-2 py-0.5 rounded ${canDelete ? "text-red-400 hover:text-red-600" : "text-gray-200 cursor-not-allowed"}`}
        title={isCurrentStage ? "현재 단계는 삭제 불가" : hasHistory ? "이력 있는 단계는 삭제 불가" : "삭제"}
      >
        삭제
      </button>
    </div>
  );
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  applicationId: number;
  currentStageId: number | null;
  initialStages: ApplicationStage[];
  historyStageIds: Set<number>;
  onSaved: (stages: ApplicationStage[]) => void;
}

export default function StageEditModal({
  isOpen, onClose, applicationId, currentStageId, initialStages, historyStageIds, onSaved
}: Props) {
  const [stages, setStages] = useState<ApplicationStage[]>([]);
  const [newName, setNewName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) setStages([...initialStages].sort((a, b) => a.order - b.order));
  }, [isOpen, initialStages]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setStages((prev) => {
        const oldIndex = prev.findIndex((s) => s.id === active.id);
        const newIndex = prev.findIndex((s) => s.id === over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const handleRename = (id: number, name: string) => {
    if (!name.trim()) return;
    setStages((prev) => prev.map((s) => s.id === id ? { ...s, name: name.trim() } : s));
  };

  const handleDelete = (id: number) => {
    setStages((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddStage = () => {
    if (!newName.trim()) return;
    const tempId = -(Date.now()); // temporary negative id for new stages
    const maxOrder = Math.max(0, ...stages.map((s) => s.order));
    setStages((prev) => [...prev, {
      id: tempId, application_id: applicationId,
      name: newName.trim(), order: maxOrder + 1, created_at: new Date().toISOString()
    }]);
    setNewName("");
  };

  const handleSave = async () => {
    setIsSaving(true);
    // Capture current stages into a local variable — do NOT read `stages` state
    // inside async callbacks, as React batches state updates and the variable
    // may be stale after setStages() calls.
    const localStages = [...stages];
    try {
      let serverStages = [...initialStages].sort((a, b) => a.order - b.order);

      // 1. Deletions (use initialStages to find removed ids)
      const deletedIds = initialStages
        .filter((s) => !localStages.some((ns) => ns.id === s.id))
        .map((s) => s.id);
      for (const id of deletedIds) {
        serverStages = await api.deleteStage(applicationId, id);
      }

      // 2. New stages (negative temp ids) — match by id diff, not name
      //    (names may be duplicated within one application)
      const idMapping = new Map<number, number>(); // tempId → realId
      const newStages = localStages.filter((s) => s.id < 0);
      for (const s of newStages) {
        const beforeIds = new Set(serverStages.map((cs) => cs.id));
        serverStages = await api.addStage(applicationId, s.name);
        const created = serverStages.find((cs) => !beforeIds.has(cs.id));
        if (created) idMapping.set(s.id, created.id);
      }

      // 3. Renames (only for stages with positive ids that changed name)
      const renamedStages = localStages.filter((s) =>
        s.id > 0 && initialStages.some((is) => is.id === s.id && is.name !== s.name)
      );
      for (const s of renamedStages) {
        serverStages = await api.renameStage(applicationId, s.id, s.name);
      }

      // 4. Reorder — build ordered id list from localStages, resolving temp ids to real ids
      const orderedIds = localStages
        .map((s) => (s.id < 0 ? idMapping.get(s.id) : s.id))
        .filter((id): id is number => id !== undefined);
      if (orderedIds.length > 1) {
        serverStages = await api.reorderStages(applicationId, orderedIds);
      }

      onSaved(serverStages);
      toast.success("단계가 저장되었습니다");
      onClose();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "저장에 실패했습니다";
      toast.error(`일부만 저장됐습니다. 다시 확인해주세요: ${msg}`);
      const refreshed = await api.listStages(applicationId);
      onSaved(refreshed);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40" />
        </TransitionChild>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
            leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="w-full max-w-sm bg-white rounded-xl shadow-xl p-6">
              <DialogTitle className="text-lg font-semibold text-gray-900 mb-4">단계 편집</DialogTitle>
              <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-2 mb-4 max-h-64 overflow-y-auto">
                    {stages.map((s) => (
                      <SortableStageRow
                        key={s.id}
                        stage={s}
                        isCurrentStage={s.id === currentStageId}
                        hasHistory={historyStageIds.has(s.id)}
                        onRename={handleRename}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
              <div className="flex gap-2 mb-4">
                <input
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="새 단계 이름"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddStage(); }}
                />
                <button onClick={handleAddStage} className="px-3 py-1.5 text-sm bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100">
                  + 추가
                </button>
              </div>
              <div className="flex justify-end gap-3">
                <button onClick={onClose} className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg">
                  취소
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSaving ? "저장 중..." : "저장"}
                </button>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  );
}
```

- [ ] **Step 2: Update StageTimeline to use dynamic stages**

```tsx
// frontend/src/components/applications/StageTimeline.tsx
import { useState } from "react";
import type { Application, ApplicationStage } from "../../types";
import StageBadge from "./StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface Props {
  application: Application;
  onTransition: () => void;
}

const today = new Date().toISOString().split("T")[0];

export default function StageTimeline({ application, onTransition }: Props) {
  const stages: ApplicationStage[] = application.stages ?? [];
  const [selectedStageId, setSelectedStageId] = useState<number | null>(
    application.current_stage_id ?? (stages[0]?.id ?? null)
  );
  const [enteredAt, setEnteredAt] = useState(today);
  const [memo, setMemo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTransition = async () => {
    if (!selectedStageId || selectedStageId === application.current_stage_id) {
      toast.error("현재 단계와 동일합니다");
      return;
    }
    setIsSubmitting(true);
    try {
      await api.transition(application.id, { stage_id: selectedStageId, entered_at: enteredAt, memo: memo || undefined });
      const stageName = stages.find((s) => s.id === selectedStageId)?.name ?? "";
      toast.success(`${stageName} 단계로 이동했습니다`);
      setMemo("");
      onTransition();
    } catch {
      toast.error("단계 전환에 실패했습니다");
    } finally {
      setIsSubmitting(false);
    }
  };

  const stageNameMap = Object.fromEntries(stages.map((s) => [s.id, s.name]));
  const histories = application.stage_histories ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* 단계 전환 폼 */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">단계 전환</h3>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2 flex-wrap">
            {stages.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedStageId(s.id)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  selectedStageId === s.id
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium"
                    : "border-gray-200 text-gray-500 hover:border-gray-400"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
          <input
            type="date"
            value={enteredAt}
            onChange={(e) => setEnteredAt(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44"
          />
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="메모 (선택)"
            rows={2}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          <button
            onClick={handleTransition}
            disabled={isSubmitting}
            className="self-start px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? "저장 중..." : "단계 변경"}
          </button>
        </div>
      </div>

      {/* 이력 */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">이력</h3>
        {histories.length === 0 ? (
          <p className="text-sm text-gray-400">이력이 없습니다</p>
        ) : (
          <ol className="relative border-l border-gray-200 flex flex-col gap-4 ml-3">
            {[...histories].reverse().map((h) => (
              <li key={h.id} className="ml-4">
                <div className="absolute w-2.5 h-2.5 bg-indigo-400 rounded-full -left-1.5 top-1.5" />
                <div className="flex items-center gap-2">
                  <StageBadge label={h.stage_name ?? "(삭제된 단계)"} />
                  <span className="text-xs text-gray-400">
                    {format(new Date(h.entered_at), "yyyy.MM.dd", { locale: ko })}
                  </span>
                </div>
                {h.memo && <p className="text-xs text-gray-500 mt-1">{h.memo}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Check TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | head -40`

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/applications/StageTimeline.tsx frontend/src/components/applications/StageEditModal.tsx
git commit -m "feat: add StageEditModal and update StageTimeline for dynamic stages"
```

---

## Task 12: ApplicationTable + ApplicationForm

**Files:**
- Modify: `frontend/src/components/table/ApplicationTable.tsx`
- Modify: `frontend/src/components/applications/ApplicationForm.tsx`

- [ ] **Step 1: Update ApplicationTable**

Add `current_stage_name` and `status` columns; update filter dropdown to use `status`:

```tsx
// frontend/src/components/table/ApplicationTable.tsx
import { useNavigate } from "react-router-dom";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES, STATUS_COLORS } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
  onEdit: (app: Application) => void;
  statusFilter: ApplicationStatus | "전체";
  onStatusFilter: (s: ApplicationStatus | "전체") => void;
}

export default function ApplicationTable({ applications, onEdit, statusFilter, onStatusFilter }: Props) {
  const navigate = useNavigate();
  const { deleteApplication } = useApplicationStore();

  const handleDelete = async (app: Application) => {
    if (!window.confirm(`"${app.company_name}" 지원 내역을 삭제하시겠습니까?`)) return;
    try {
      await deleteApplication(app.id);
      toast.success("삭제되었습니다");
    } catch {
      toast.error("삭제에 실패했습니다");
    }
  };

  return (
    <div>
      {/* Filter */}
      <div className="flex gap-2 mb-4">
        {(["전체", ...APPLICATION_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => onStatusFilter(s)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
              statusFilter === s
                ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium"
                : "border-gray-200 text-gray-500 hover:border-gray-400"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {applications.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg">지원 내역이 없습니다</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="pb-3 font-medium">회사명</th>
                <th className="pb-3 font-medium">포지션</th>
                <th className="pb-3 font-medium">현재 단계</th>
                <th className="pb-3 font-medium">상태</th>
                <th className="pb-3 font-medium">지원일</th>
                <th className="pb-3 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {applications.map((app) => (
                <tr
                  key={app.id}
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/applications/${app.id}`)}
                >
                  <td className="py-3 font-medium text-gray-900">{app.company_name}</td>
                  <td className="py-3 text-gray-600">{app.position}</td>
                  <td className="py-3">
                    <StageBadge label={app.current_stage_name ?? "—"} />
                  </td>
                  <td className="py-3">
                    <StageBadge label={app.status} status={app.status} />
                  </td>
                  <td className="py-3 text-gray-500">
                    {format(new Date(app.apply_date), "yyyy.MM.dd", { locale: ko })}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      aria-label={`${app.company_name} 수정`}
                      className="text-gray-400 hover:text-indigo-600 text-xs mr-3 transition-colors"
                      onClick={(e) => { e.stopPropagation(); onEdit(app); }}
                    >
                      수정
                    </button>
                    <button
                      aria-label={`${app.company_name} 삭제`}
                      className="text-gray-400 hover:text-red-500 text-xs transition-colors"
                      onClick={(e) => { e.stopPropagation(); handleDelete(app); }}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Update ApplicationsPage to pass filter props**

In `frontend/src/pages/ApplicationsPage.tsx`, add `statusFilter` state and pass it to `ApplicationTable`:

```tsx
// In ApplicationsPage.tsx, add state:
const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "전체">("전체");

// Filter applications:
const filteredApplications = statusFilter === "전체"
  ? applications
  : applications.filter((a) => a.status === statusFilter);

// Pass to ApplicationTable:
<ApplicationTable
  applications={filteredApplications}
  onEdit={openEdit}
  statusFilter={statusFilter}
  onStatusFilter={setStatusFilter}
/>
```

Import `ApplicationStatus` from `"../types"`.

- [ ] **Step 3: Update ApplicationForm to add status dropdown (edit mode only)**

In `frontend/src/components/applications/ApplicationForm.tsx`, add a `status` field to the form when editing:

```tsx
// Add to form state (edit mode only):
const [editStatus, setEditStatus] = useState<ApplicationStatus>(editTarget?.status ?? "진행중");

// In useEffect reset:
setEditStatus(editTarget?.status ?? "진행중");

// In handleSubmit, if editTarget, pass status:
if (editTarget) {
  await updateApplication(editTarget.id, { ...form, status: editStatus });
}

// In the form JSX, after job_url field (only when editTarget is set):
{editTarget && (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">상태</label>
    <select
      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      value={editStatus}
      onChange={(e) => setEditStatus(e.target.value as ApplicationStatus)}
    >
      {APPLICATION_STATUSES.map((s) => (
        <option key={s} value={s}>{s}</option>
      ))}
    </select>
  </div>
)}
```

Import `APPLICATION_STATUSES`, `ApplicationStatus` from `"../../types"`.

- [ ] **Step 4: Check TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit 2>&1 | head -40`

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/table/ApplicationTable.tsx frontend/src/components/applications/ApplicationForm.tsx frontend/src/pages/ApplicationsPage.tsx
git commit -m "feat: update ApplicationTable with status filter and ApplicationForm with status field"
```

---

## Task 13: ApplicationDetailPage Wiring

**Files:**
- Modify: `frontend/src/pages/ApplicationDetailPage.tsx`

- [ ] **Step 1: Update ApplicationDetailPage**

Wire in `StageEditModal` and update the header badge to show status:

```tsx
// frontend/src/pages/ApplicationDetailPage.tsx
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { Application, ApplicationStage } from "../types";
import { api } from "../api/applications";
import StageTimeline from "../components/applications/StageTimeline";
import StageEditModal from "../components/applications/StageEditModal";
import MarkdownEditor from "../components/notes/MarkdownEditor";
import StageBadge from "../components/applications/StageBadge";
import toast from "react-hot-toast";

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stageEditOpen, setStageEditOpen] = useState(false);

  const fetchApplication = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.get(Number(id));
      setApplication(data);
    } catch {
      toast.error("지원 내역을 불러오지 못했습니다");
      navigate("/applications");
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchApplication(); }, [fetchApplication]);

  if (isLoading) return <div className="p-6 text-center text-gray-400">불러오는 중...</div>;
  if (!application) return null;

  const stages = application.stages ?? [];
  const historyStageIds = new Set((application.stage_histories ?? []).map((h) => h.stage_id));

  const handleStagesSaved = (newStages: ApplicationStage[]) => {
    setApplication((prev) => prev ? { ...prev, stages: newStages } : prev);
    fetchApplication(); // Re-fetch to sync all derived fields
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <button
            onClick={() => navigate(-1)}
            className="text-sm text-gray-400 hover:text-gray-600 mb-2 flex items-center gap-1"
          >
            ← 목록으로
          </button>
          <h1 className="text-2xl font-bold text-gray-900">{application.company_name}</h1>
          <p className="text-gray-500 mt-0.5">{application.position}</p>
        </div>
        <div className="flex items-center gap-3">
          <StageBadge
            label={application.current_stage_name ?? "—"}
            status={application.status}
            className="text-sm px-3 py-1"
          />
          <button
            onClick={() => setStageEditOpen(true)}
            className="text-sm text-gray-400 hover:text-indigo-600 border border-gray-200 hover:border-indigo-300 px-3 py-1 rounded-lg transition-colors"
          >
            단계 편집
          </button>
        </div>
      </div>

      {/* 본문 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <StageTimeline application={application} onTransition={fetchApplication} />
        </div>
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-4">면접 준비 노트</h3>
            <MarkdownEditor
              applicationId={application.id}
              initialValue={application.notes_markdown}
            />
          </div>
        </div>
      </div>

      <StageEditModal
        isOpen={stageEditOpen}
        onClose={() => setStageEditOpen(false)}
        applicationId={application.id}
        currentStageId={application.current_stage_id}
        initialStages={stages}
        historyStageIds={historyStageIds}
        onSaved={handleStagesSaved}
      />
    </div>
  );
}
```

- [ ] **Step 2: Final TypeScript check**

Run: `cd frontend && npx tsc --noEmit 2>&1`
Expected: No errors. Fix any remaining type errors.

- [ ] **Step 3: Run the full backend test suite one last time**

Run: `cd backend && python -m pytest tests/ -v`
Expected: All PASS

- [ ] **Step 4: Start both servers and manually verify**

```bash
# Terminal 1
cd backend && uvicorn app.main:app --reload

# Terminal 2
cd frontend && npm run dev
```

Verify:
- Creating a new application generates 4 default stages
- "단계 편집" button opens modal on detail page
- Adding/renaming/deleting stages works
- Dragging to 탈락 column triggers RejectionModal
- Dragging to 합격 column updates status immediately
- Reverse drag (탈락 → 진행중) shows toast
- Table view shows current stage + status columns with filter
- Dashboard StatsCards shows 진행중/합격/탈락 counts

- [ ] **Step 5: Final commit**

```bash
git add frontend/src/pages/ApplicationDetailPage.tsx
git commit -m "feat: wire StageEditModal into ApplicationDetailPage"
```
