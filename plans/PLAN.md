# Per-Stage Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add per-stage WYSIWYG notes to each application stage, plus a persistent common notes field on the application, replacing the existing Markdown editor.

**Architecture:** Backend adds `notes TEXT` to `application_stages` and renames `notes_markdown → notes` on `applications` via idempotent startup migration. A new `PATCH /applications/{id}/stages/{stage_id}/notes` endpoint saves stage notes. Frontend replaces `MarkdownEditor` with a Tiptap WYSIWYG component, adds `StageNotesPanel` and `CommonNotesPanel`, refactors `StageTimeline` to separate transition-target state from notes-selection state, and rewires `ApplicationDetailPage` to the new two-column layout.

**Tech Stack:** FastAPI + SQLAlchemy 2 + SQLite (backend), React 18 + TypeScript + Tiptap (`@tiptap/react` + `@tiptap/starter-kit`) (frontend)

**Spec:** `docs/superpowers/specs/2026-03-27-per-stage-notes-design.md`

---

## File Map

| File | Change |
|---|---|
| `backend/app/models/application_stage.py` | Add `notes: Mapped[str \| None]` |
| `backend/app/models/application.py` | Rename `notes_markdown` → `notes` |
| `backend/app/crud/migration.py` | Add notes migration block |
| `backend/app/schemas/application_stage.py` | Add `notes` to `ApplicationStageOut`; add `StageNotesUpdate` |
| `backend/app/schemas/application.py` | Rename `notes_markdown` → `notes` in `ApplicationOut` + `NotesUpdate` |
| `backend/app/crud/stages.py` | Add `update_stage_notes` |
| `backend/app/crud/applications.py` | Rename `notes_markdown` → `notes` in `update_notes` |
| `backend/app/routers/applications.py` | Update `_to_detail`, `update_notes`, add stage-notes endpoint |
| `backend/tests/test_stages.py` | Add stage-notes + migration tests |
| `frontend/src/types/index.ts` | Rename `notes_markdown` → `notes`; add `notes` to `ApplicationStage` |
| `frontend/src/api/applications.ts` | Rename `saveNotes` params; add `saveStageNotes` |
| `frontend/src/components/notes/WysiwygEditor.tsx` | **Create** Tiptap WYSIWYG editor |
| `frontend/src/components/notes/MarkdownEditor.tsx` | **Delete** |
| `frontend/src/components/applications/StageNotesPanel.tsx` | **Create** |
| `frontend/src/components/applications/CommonNotesPanel.tsx` | **Create** |
| `frontend/src/components/applications/StageTimeline.tsx` | Separate `transitionTargetId` from `selectedStageId` prop |
| `frontend/src/components/applications/StageEditModal.tsx` | Add notes-delete confirmation |
| `frontend/src/pages/ApplicationDetailPage.tsx` | New layout + state wiring |

---

## Task 1: Backend models + migration

**Files:**
- Modify: `backend/app/models/application_stage.py`
- Modify: `backend/app/models/application.py`
- Modify: `backend/app/crud/migration.py`

- [ ] **Step 1: Add `notes` column to `ApplicationStage` model**

In `backend/app/models/application_stage.py`, add `Text` to the import and add the `notes` field after `order`:

```python
# backend/app/models/application_stage.py
from datetime import datetime
from sqlalchemy import String, Text, Integer, DateTime, ForeignKey, UniqueConstraint, func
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
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    application: Mapped["Application"] = relationship(
        "Application", back_populates="stages", foreign_keys=[application_id]
    )
    stage_histories: Mapped[list["StageHistory"]] = relationship(
        "StageHistory", back_populates="stage_ref"
    )
```

- [ ] **Step 2: Rename `notes_markdown` → `notes` in `Application` model**

In `backend/app/models/application.py`, change line 27:
```python
    notes_markdown: Mapped[str | None] = mapped_column(Text)
```
→
```python
    notes: Mapped[str | None] = mapped_column(Text)
```

- [ ] **Step 3: Add `_run_notes_migration` to `migration.py`**

Add this function to `backend/app/crud/migration.py`:

```python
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
```

In `run_migration`, call `_run_notes_migration(db)` in two places:

1. In the early-return branch (when `stage_id` already exists), add it after `_drop_old_stage_columns(db)`:
```python
    if _stage_id_column_exists(db):
        _drop_old_stage_columns(db)
        _run_notes_migration(db)
        return
```

2. At the very end of the function, just before `print("[migration] Done.")`:
```python
    _run_notes_migration(db)
    print("[migration] Done.")
```

- [ ] **Step 4: Verify existing tests pass**

```bash
cd backend && python -m pytest tests/ -x -q
```
Expected: all existing tests pass

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/application_stage.py backend/app/models/application.py backend/app/crud/migration.py
git commit -m "feat: add notes column to application_stages, rename notes_markdown→notes, add notes migration"
```

---

## Task 2: Backend schemas + CRUD

**Files:**
- Modify: `backend/app/schemas/application_stage.py`
- Modify: `backend/app/schemas/application.py`
- Modify: `backend/app/crud/stages.py`
- Modify: `backend/app/crud/applications.py`

- [ ] **Step 1: Update `ApplicationStageOut` and add `StageNotesUpdate`**

Replace `backend/app/schemas/application_stage.py`:

```python
# backend/app/schemas/application_stage.py
from datetime import datetime
from pydantic import BaseModel


class ApplicationStageOut(BaseModel):
    id: int
    application_id: int
    name: str
    order: int
    notes: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class StageCreate(BaseModel):
    name: str


class StageRename(BaseModel):
    name: str


class StageReorder(BaseModel):
    stage_ids: list[int]


class StageNotesUpdate(BaseModel):
    notes: str
```

- [ ] **Step 2: Rename `notes_markdown` → `notes` in application schemas**

In `backend/app/schemas/application.py`:

Line 41 — change `ApplicationOut` field:
```python
    notes_markdown: str | None
```
→
```python
    notes: str | None
```

Lines 54–55 — change `NotesUpdate`:
```python
class NotesUpdate(BaseModel):
    notes_markdown: str
```
→
```python
class NotesUpdate(BaseModel):
    notes: str
```

- [ ] **Step 3: Add `update_stage_notes` to `crud/stages.py`**

Add at the end of `backend/app/crud/stages.py`:

```python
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
```

- [ ] **Step 4: Rename `notes_markdown` → `notes` in `crud/applications.py`**

Change `update_notes` function (lines 124–131):
```python
def update_notes(db: Session, app_id: int, notes_markdown: str) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.notes_markdown = notes_markdown
    db.commit()
    db.refresh(application)
    return application
```
→
```python
def update_notes(db: Session, app_id: int, notes: str) -> Application | None:
    application = get_application(db, app_id)
    if not application:
        return None
    application.notes = notes
    db.commit()
    db.refresh(application)
    return application
```

- [ ] **Step 5: Run tests**

```bash
cd backend && python -m pytest tests/ -x -q
```
Expected: all pass (router still calls `data.notes_markdown` — that breaks in Task 3)

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas/application_stage.py backend/app/schemas/application.py backend/app/crud/stages.py backend/app/crud/applications.py
git commit -m "feat: add StageNotesUpdate schema, notes field in schemas, update_stage_notes CRUD"
```

---

## Task 3: Backend router

**Files:**
- Modify: `backend/app/routers/applications.py`

- [ ] **Step 1: Add `notes` to stage dict in `_to_detail`**

Change lines 27–31 in `backend/app/routers/applications.py`:
```python
    base["stages"] = [
        {"id": s.id, "application_id": s.application_id, "name": s.name,
         "order": s.order, "created_at": s.created_at}
        for s in app.stages
    ]
```
→
```python
    base["stages"] = [
        {"id": s.id, "application_id": s.application_id, "name": s.name,
         "order": s.order, "notes": s.notes, "created_at": s.created_at}
        for s in app.stages
    ]
```

- [ ] **Step 2: Fix `update_notes` to use renamed field**

Change line 98:
```python
    app = crud.update_notes(db, app_id, data.notes_markdown)
```
→
```python
    app = crud.update_notes(db, app_id, data.notes)
```

- [ ] **Step 3: Import `StageNotesUpdate` and add new endpoint**

Change line 9 (schema imports):
```python
from app.schemas.application_stage import StageCreate, StageRename, StageReorder, ApplicationStageOut
```
→
```python
from app.schemas.application_stage import StageCreate, StageRename, StageReorder, ApplicationStageOut, StageNotesUpdate
```

Add the new endpoint at the end of the file:
```python
@router.patch("/{app_id}/stages/{stage_id}/notes", response_model=ApplicationStageOut)
def update_stage_notes(app_id: int, stage_id: int, data: StageNotesUpdate, db: Session = Depends(get_db)):
    try:
        stage = stage_crud.update_stage_notes(db, app_id, stage_id, data.notes)
    except ValueError:
        raise HTTPException(status_code=404, detail="Stage not found")
    return stage
```

- [ ] **Step 4: Run all backend tests**

```bash
cd backend && python -m pytest tests/ -x -q
```
Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers/applications.py
git commit -m "feat: add PATCH stage notes endpoint, fix _to_detail and update_notes field names"
```

---

## Task 4: Backend tests

**Files:**
- Modify: `backend/tests/test_stages.py`

- [ ] **Step 1: Add tests at end of `test_stages.py`**

```python
# ── Stage notes endpoint ──────────────────────────────────────────────────────

def test_stage_notes_set(client):
    app_resp = client.post("/api/v1/applications", json={
        "company_name": "노트테스트", "position": "개발자", "apply_date": "2026-01-01"
    }).json()
    stage_id = app_resp["stages"][0]["id"]
    app_id = app_resp["id"]

    resp = client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                        json={"notes": "<p>자기소개서 내용</p>"})
    assert resp.status_code == 200
    assert resp.json()["notes"] == "<p>자기소개서 내용</p>"


def test_stage_notes_overwrite(client):
    app_resp = client.post("/api/v1/applications", json={
        "company_name": "노트테스트2", "position": "QA", "apply_date": "2026-01-01"
    }).json()
    stage_id = app_resp["stages"][0]["id"]
    app_id = app_resp["id"]

    client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                 json={"notes": "<p>초안</p>"})
    resp = client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                        json={"notes": "<p>최종본</p>"})
    assert resp.status_code == 200
    assert resp.json()["notes"] == "<p>최종본</p>"


def test_stage_notes_404_wrong_app(client):
    app1 = client.post("/api/v1/applications", json={
        "company_name": "앱1", "position": "개발", "apply_date": "2026-01-01"
    }).json()
    app2 = client.post("/api/v1/applications", json={
        "company_name": "앱2", "position": "개발", "apply_date": "2026-01-01"
    }).json()
    app2_stage_id = app2["stages"][0]["id"]

    resp = client.patch(f"/api/v1/applications/{app1['id']}/stages/{app2_stage_id}/notes",
                        json={"notes": "some notes"})
    assert resp.status_code == 404


def test_stage_notes_clear(client):
    app_resp = client.post("/api/v1/applications", json={
        "company_name": "클리어테스트", "position": "개발자", "apply_date": "2026-01-01"
    }).json()
    stage_id = app_resp["stages"][0]["id"]
    app_id = app_resp["id"]

    client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                 json={"notes": "<p>some notes</p>"})
    resp = client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                        json={"notes": ""})
    assert resp.status_code == 200
    assert resp.json()["notes"] == ""


def test_migration_notes_idempotent(db):
    from app.crud.migration import _run_notes_migration
    _run_notes_migration(db)
    _run_notes_migration(db)  # must not raise


def test_application_detail_has_notes_field(client):
    resp = client.post("/api/v1/applications", json={
        "company_name": "필드테스트", "position": "개발자", "apply_date": "2026-01-01"
    })
    app_id = resp.json()["id"]
    detail = client.get(f"/api/v1/applications/{app_id}").json()
    assert "notes" in detail
    assert "notes_markdown" not in detail


def test_application_stage_in_detail_has_notes(client):
    resp = client.post("/api/v1/applications", json={
        "company_name": "스테이지노트", "position": "개발자", "apply_date": "2026-01-01"
    })
    detail = resp.json()
    for stage in detail["stages"]:
        assert "notes" in stage
```

- [ ] **Step 2: Run failing tests first**

```bash
cd backend && python -m pytest tests/test_stages.py::test_stage_notes_set tests/test_stages.py::test_application_detail_has_notes_field -v
```
Expected: both PASS

- [ ] **Step 3: Run all tests**

```bash
cd backend && python -m pytest tests/ -v
```
Expected: all pass

- [ ] **Step 4: Commit**

```bash
git add backend/tests/test_stages.py
git commit -m "test: add stage notes endpoint and migration notes tests"
```

---

## Task 5: Frontend types + API client + install Tiptap

**Files:**
- Modify: `frontend/src/types/index.ts`
- Modify: `frontend/src/api/applications.ts`
- Modify: `frontend/src/pages/ApplicationDetailPage.tsx` (temporary fix)

- [ ] **Step 1: Install Tiptap**

```bash
cd frontend && npm install @tiptap/react @tiptap/starter-kit
```
Expected: installed with no errors

- [ ] **Step 2: Update `ApplicationStage` interface — add `notes` field**

In `frontend/src/types/index.ts`, change the `ApplicationStage` interface:
```typescript
export interface ApplicationStage {
  id: number;
  application_id: number;
  name: string;
  order: number;
  notes?: string | null;
  created_at: string;
}
```

- [ ] **Step 3: Rename `notes_markdown` → `notes` in `Application` interface**

In `frontend/src/types/index.ts`, line 39, change:
```typescript
  notes_markdown: string | null;
```
→
```typescript
  notes: string | null;
```

- [ ] **Step 4: Update `api.saveNotes` and add `api.saveStageNotes`**

In `frontend/src/api/applications.ts`, change `saveNotes` (lines 30–31):
```typescript
  saveNotes: (id: number, notes_markdown: string) =>
    client.put<Application>(`/applications/${id}/notes`, { notes_markdown }).then((r) => r.data),
```
→
```typescript
  saveNotes: (id: number, notes: string) =>
    client.put<Application>(`/applications/${id}/notes`, { notes }).then((r) => r.data),

  saveStageNotes: (appId: number, stageId: number, notes: string) =>
    client.patch<ApplicationStage>(`/applications/${appId}/stages/${stageId}/notes`, { notes }).then((r) => r.data),
```

- [ ] **Step 5: Fix `notes_markdown` reference in `ApplicationDetailPage`**

In `frontend/src/pages/ApplicationDetailPage.tsx`, change line 84:
```tsx
              initialValue={application.notes_markdown}
```
→
```tsx
              initialValue={application.notes}
```

- [ ] **Step 6: Build check**

```bash
cd frontend && npm run build 2>&1 | head -40
```
Expected: no TypeScript errors

- [ ] **Step 7: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/api/applications.ts frontend/src/pages/ApplicationDetailPage.tsx frontend/package.json frontend/package-lock.json
git commit -m "feat: update types/API for notes rename, install tiptap"
```

---

## Task 6: WysiwygEditor component

**Files:**
- Create: `frontend/src/components/notes/WysiwygEditor.tsx`

- [ ] **Step 1: Create `WysiwygEditor.tsx`**

```tsx
// frontend/src/components/notes/WysiwygEditor.tsx
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

interface Props {
  value: string;
  onBlur: (html: string) => void;
  placeholder?: string;
}

export default function WysiwygEditor({ value, onBlur, placeholder }: Props) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    onBlur: ({ editor }) => {
      onBlur(editor.getHTML());
    },
  });

  if (!editor) return null;

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-gray-100 bg-gray-50 flex-wrap">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          title="굵게"
        >
          B
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          title="기울임"
        >
          <em>I</em>
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          active={editor.isActive("heading", { level: 2 })}
          title="제목2"
        >
          H2
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          active={editor.isActive("heading", { level: 3 })}
          title="제목3"
        >
          H3
        </ToolbarButton>
        <div className="w-px h-4 bg-gray-200 mx-1" />
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          title="목록"
        >
          •—
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          title="번호 목록"
        >
          1—
        </ToolbarButton>
      </div>
      <div className="relative">
        {editor.isEmpty && placeholder && (
          <p className="absolute top-3 left-3 text-sm text-gray-400 pointer-events-none select-none">
            {placeholder}
          </p>
        )}
        <EditorContent
          editor={editor}
          className="prose prose-sm max-w-none px-3 py-3 min-h-[120px] focus-within:outline-none text-sm text-gray-700 [&_.ProseMirror]:outline-none"
        />
      </div>
    </div>
  );
}

interface ToolbarButtonProps {
  onClick: () => void;
  active: boolean;
  title: string;
  children: React.ReactNode;
}

function ToolbarButton({ onClick, active, title, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      className={`px-1.5 py-0.5 text-xs rounded transition-colors font-mono ${
        active
          ? "bg-indigo-100 text-indigo-700"
          : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
      }`}
    >
      {children}
    </button>
  );
}
```

- [ ] **Step 2: Build check**

```bash
cd frontend && npm run build 2>&1 | head -30
```
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/notes/WysiwygEditor.tsx
git commit -m "feat: add WysiwygEditor component (Tiptap, blur-save, toolbar)"
```

---

## Task 7: StageNotesPanel + CommonNotesPanel

**Files:**
- Create: `frontend/src/components/applications/StageNotesPanel.tsx`
- Create: `frontend/src/components/applications/CommonNotesPanel.tsx`

- [ ] **Step 1: Create `StageNotesPanel.tsx`**

```tsx
// frontend/src/components/applications/StageNotesPanel.tsx
import WysiwygEditor from "../notes/WysiwygEditor";
import { api } from "../../api/applications";
import type { ApplicationStage } from "../../types";
import toast from "react-hot-toast";

interface Props {
  stage: ApplicationStage;
  applicationId: number;
  onSaved: (updatedStage: ApplicationStage) => void;
}

export default function StageNotesPanel({ stage, applicationId, onSaved }: Props) {
  const handleBlur = async (html: string) => {
    try {
      const updated = await api.saveStageNotes(applicationId, stage.id, html);
      onSaved(updated);
    } catch {
      toast.error("노트 저장에 실패했습니다");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-gray-900 mb-4">{stage.name} 노트</h3>
      <WysiwygEditor
        value={stage.notes ?? ""}
        onBlur={handleBlur}
        placeholder={`${stage.name} 단계 준비 내용을 작성하세요...`}
      />
    </div>
  );
}
```

- [ ] **Step 2: Create `CommonNotesPanel.tsx`**

```tsx
// frontend/src/components/applications/CommonNotesPanel.tsx
import WysiwygEditor from "../notes/WysiwygEditor";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface Props {
  applicationId: number;
  initialValue: string | null;
}

export default function CommonNotesPanel({ applicationId, initialValue }: Props) {
  const handleBlur = async (html: string) => {
    try {
      await api.saveNotes(applicationId, html);
    } catch {
      toast.error("메모 저장에 실패했습니다");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="mb-4">
        <h3 className="font-semibold text-gray-900">공통 메모</h3>
        <p className="text-xs text-gray-400 mt-0.5">기업 문화, 근무 방식 등</p>
      </div>
      <WysiwygEditor
        value={initialValue ?? ""}
        onBlur={handleBlur}
        placeholder="기업 문화, 근무 방식, 복지 등을 메모해두세요..."
      />
    </div>
  );
}
```

- [ ] **Step 3: Build check**

```bash
cd frontend && npm run build 2>&1 | head -30
```
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/applications/StageNotesPanel.tsx frontend/src/components/applications/CommonNotesPanel.tsx
git commit -m "feat: add StageNotesPanel and CommonNotesPanel"
```

---

## Task 8: StageTimeline refactor

**Files:**
- Modify: `frontend/src/components/applications/StageTimeline.tsx`

The current `selectedStageId` state serves two purposes: transition target + visual highlight. We separate them: keep internal `transitionTargetId` for transition logic, add `selectedStageId` prop for notes highlight from parent.

- [ ] **Step 1: Update Props interface**

Change the `Props` interface (lines 10–13):
```typescript
interface Props {
  application: Application;
  onTransition: () => void;
  selectedStageId?: number | null;
  onStageSelect?: (stageId: number) => void;
}
```

- [ ] **Step 2: Update function signature**

Change line 17:
```typescript
export default function StageTimeline({ application, onTransition, selectedStageId, onStageSelect }: Props) {
```

- [ ] **Step 3: Rename internal state**

Change lines 19–21:
```typescript
  const [transitionTargetId, setTransitionTargetId] = useState<number | null>(
    application.current_stage_id ?? (stages[0]?.id ?? null)
  );
```

- [ ] **Step 4: Update `handleTransition` to use `transitionTargetId`**

Lines 26–27:
```typescript
  const handleTransition = async () => {
    if (!transitionTargetId || transitionTargetId === application.current_stage_id) {
      toast.error("현재 단계와 동일합니다");
      return;
    }
    setIsSubmitting(true);
    try {
      await api.transition(application.id, { stage_id: transitionTargetId, entered_at: enteredAt, memo: memo || undefined });
      const stageName = stages.find((s) => s.id === transitionTargetId)?.name ?? "";
```

- [ ] **Step 5: Update stage pill onClick and active class**

Change the stage pill in the JSX (inside `.map((s) => ...)`):
```tsx
              <button
                key={s.id}
                onClick={() => {
                  setTransitionTargetId(s.id);
                  onStageSelect?.(s.id);
                }}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  transitionTargetId === s.id
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium"
                    : selectedStageId === s.id
                    ? "border-indigo-300 bg-indigo-50/50 text-indigo-600"
                    : "border-gray-200 text-gray-500 hover:border-gray-400"
                }`}
              >
                {s.name}
              </button>
```

- [ ] **Step 6: Build check**

```bash
cd frontend && npm run build 2>&1 | head -30
```
Expected: no errors

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/applications/StageTimeline.tsx
git commit -m "refactor: separate transitionTargetId (internal) from selectedStageId prop in StageTimeline"
```

---

## Task 9: StageEditModal — notes delete confirmation

**Files:**
- Modify: `frontend/src/components/applications/StageEditModal.tsx`

- [ ] **Step 1: Add `deleteConfirm` state**

After the `isSaving` state (line 77), add:
```typescript
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; name: string } | null>(null);
```

- [ ] **Step 2: Update `handleDelete` to check notes**

Replace `handleDelete` (lines 99–101):
```typescript
  const handleDelete = (id: number) => {
    const stage = stages.find((s) => s.id === id);
    if (stage?.notes) {
      setDeleteConfirm({ id, name: stage.name });
    } else {
      setStages((prev) => prev.filter((s) => s.id !== id));
    }
  };
```

- [ ] **Step 3: Add confirmation dialog to JSX**

Inside `DialogPanel`, just before the closing `</DialogPanel>` tag (after the save/cancel buttons), add:

```tsx
              {deleteConfirm && (
                <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
                  <div className="bg-white rounded-xl shadow-2xl border border-gray-200 p-6 max-w-xs w-full mx-auto mt-32">
                    <p className="text-sm font-semibold text-gray-900 mb-2">단계 삭제</p>
                    <p className="text-sm text-gray-600 mb-4">
                      <span className="font-medium">"{deleteConfirm.name}"</span> 단계의 노트도 함께 삭제됩니다. 계속할까요?
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                      >
                        취소
                      </button>
                      <button
                        onClick={() => {
                          setStages((prev) => prev.filter((s) => s.id !== deleteConfirm.id));
                          setDeleteConfirm(null);
                        }}
                        className="px-3 py-1.5 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                </div>
              )}
```

- [ ] **Step 4: Build check**

```bash
cd frontend && npm run build 2>&1 | head -30
```
Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/applications/StageEditModal.tsx
git commit -m "feat: show notes-deletion confirmation dialog in StageEditModal"
```

---

## Task 10: ApplicationDetailPage — new layout

**Files:**
- Modify: `frontend/src/pages/ApplicationDetailPage.tsx`
- Delete: `frontend/src/components/notes/MarkdownEditor.tsx`

- [ ] **Step 1: Rewrite `ApplicationDetailPage.tsx`**

Replace the entire file:

```tsx
// frontend/src/pages/ApplicationDetailPage.tsx
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { Application, ApplicationStage } from "../types";
import { api } from "../api/applications";
import StageTimeline from "../components/applications/StageTimeline";
import StageEditModal from "../components/applications/StageEditModal";
import StageNotesPanel from "../components/applications/StageNotesPanel";
import CommonNotesPanel from "../components/applications/CommonNotesPanel";
import StageBadge from "../components/applications/StageBadge";
import toast from "react-hot-toast";

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stageEditOpen, setStageEditOpen] = useState(false);
  const [selectedStageId, setSelectedStageId] = useState<number | null>(null);

  const fetchApplication = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.get(Number(id));
      setApplication(data);
      setSelectedStageId((prev) => prev ?? data.current_stage_id ?? null);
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
  const selectedStage = stages.find((s) => s.id === selectedStageId) ?? null;

  const handleStagesSaved = (newStages: ApplicationStage[]) => {
    setApplication((prev) => prev ? { ...prev, stages: newStages } : prev);
    fetchApplication();
  };

  const handleStageNoteSaved = (updatedStage: ApplicationStage) => {
    setApplication((prev) =>
      prev ? {
        ...prev,
        stages: prev.stages?.map((s) => s.id === updatedStage.id ? updatedStage : s),
      } : prev
    );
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
        {/* 왼쪽: 타임라인 + 공통 메모 */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          <StageTimeline
            application={application}
            onTransition={fetchApplication}
            selectedStageId={selectedStageId}
            onStageSelect={setSelectedStageId}
          />
          <CommonNotesPanel
            applicationId={application.id}
            initialValue={application.notes}
          />
        </div>

        {/* 오른쪽: 단계 노트 */}
        <div className="lg:col-span-2">
          {selectedStage ? (
            <StageNotesPanel
              key={selectedStage.id}
              stage={selectedStage}
              applicationId={application.id}
              onSaved={handleStageNoteSaved}
            />
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400 text-sm">
              단계를 선택하면 노트를 작성할 수 있어요
            </div>
          )}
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

Note: `key={selectedStage.id}` on `StageNotesPanel` forces Tiptap to re-initialize when switching stages, so the editor always shows the correct content.

- [ ] **Step 2: Delete `MarkdownEditor.tsx`**

```bash
cd frontend && git rm src/components/notes/MarkdownEditor.tsx
```

- [ ] **Step 3: Final build — zero errors**

```bash
cd frontend && npm run build 2>&1
```
Expected: zero errors, no warnings about missing imports

- [ ] **Step 4: Run all backend tests**

```bash
cd backend && python -m pytest tests/ -v
```
Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/ApplicationDetailPage.tsx
git commit -m "feat: rewire ApplicationDetailPage to per-stage notes layout, delete MarkdownEditor"
```

---

## Manual Test Checklist

After all tasks complete, verify in the browser (`npm run dev` + backend running):

- [ ] Open application detail → right panel shows current stage's notes
- [ ] Click a different stage pill → right panel switches to that stage's notes
- [ ] Type notes in a stage panel → click elsewhere → reload → notes persist
- [ ] Type in the common notes panel → click elsewhere → reload → persists
- [ ] Open "단계 편집" → try to delete a stage WITHOUT notes → no dialog, deletes immediately
- [ ] Open "단계 편집" → save notes for a stage first → try to delete → confirmation dialog appears
- [ ] Cancel deletion → stage remains; confirm → stage removed
- [ ] Create new application → detail page → first stage's notes panel shows (empty)
