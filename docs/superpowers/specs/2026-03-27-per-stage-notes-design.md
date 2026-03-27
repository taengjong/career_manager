# Per-Stage Notes Design

## Overview

Add per-stage rich text notes to each application, alongside a persistent common notes field for company-level information (culture, work style, etc.). Replace the existing Markdown editor with a WYSIWYG editor throughout.

## Goals

- Each `ApplicationStage` gets its own rich text notes field (e.g., 자기소개서 for 서류, interview prep for 1차 면접)
- `Application` retains a common notes field for company-level memos
- Both editors use WYSIWYG (Tiptap) instead of Markdown
- Deleting a stage with notes shows a confirmation warning

## Data Model

### `application_stages` table
Add one nullable column:
```
notes  TEXT  NULL   -- HTML content for per-stage notes
```

### `applications` table
Rename existing column:
```
notes_markdown → notes   -- HTML content (was Markdown)
```

### Migration (idempotent, runs at startup)

Requires SQLite 3.35.0+ for `DROP COLUMN` (same requirement as the existing migration). Use `PRAGMA table_info` checks throughout, following the same pattern already in `migration.py`:

```python
apps_cols = [r[1] for r in db.execute(text("PRAGMA table_info(applications)")).fetchall()]
stages_cols = [r[1] for r in db.execute(text("PRAGMA table_info(application_stages)")).fetchall()]

# Rename notes_markdown → notes on applications
if "notes_markdown" in apps_cols:
    if "notes" not in apps_cols:
        # Add, copy, and drop in one guarded section so a mid-run crash is safe to retry
        db.execute(text("ALTER TABLE applications ADD COLUMN notes TEXT"))
        db.execute(text("UPDATE applications SET notes = notes_markdown"))
    # If "notes" already exists (crash between ADD and DROP on a previous run),
    # skip the copy and just drop the old column
    db.execute(text("ALTER TABLE applications DROP COLUMN notes_markdown"))

# Add notes to application_stages
if "notes" not in stages_cols:
    db.execute(text("ALTER TABLE application_stages ADD COLUMN notes TEXT"))

db.commit()
```

The copy (`UPDATE`) is inside the `if "notes" not in apps_cols` block so it does not overwrite user data on a retry after a partial crash.

Empty-string notes are stored as-is (not coerced to NULL). An empty string means the user cleared the field.

## Backend

### Model changes
- `ApplicationStage.notes: Mapped[str | None]` — new nullable Text column
- `Application.notes_markdown` renamed to `Application.notes`

### Schema changes
- `ApplicationStageOut`: add `notes: str | None`
- `ApplicationOut`: rename field `notes_markdown` → `notes` (note: `ApplicationDetail` extends `ApplicationOut`, so this single change covers both)
- `NotesUpdate` schema: rename field `notes_markdown` → `notes`
- New schema: `StageNotesUpdate` — `{ notes: str }` — empty string is valid (means user cleared the field)

### Endpoint changes

**Existing common-notes endpoint** — keep same URL and HTTP method for backward compatibility, rename body field only:
```
PUT /applications/{id}/notes
Body:    NotesUpdate { notes: str }   (was notes_markdown)
Returns: ApplicationOut
```

**New per-stage notes endpoint** — uses PATCH (partial update of one field on a sub-resource):
```
PATCH /applications/{id}/stages/{stage_id}/notes
Body:    StageNotesUpdate { notes: str }
Returns: ApplicationStageOut
404 if stage_id does not belong to application id
```

(The common-notes endpoint keeps `PUT` for backward compatibility; the new stage-notes endpoint uses `PATCH` as it is a partial sub-resource update. These are deliberately different HTTP methods.)

### CRUD
- `crud/stages.py`: add `update_stage_notes(db, stage_id, notes) -> ApplicationStage`
- `crud/applications.py`: rename `notes_markdown` → `notes` in `create_application`, `update_application`, and any dict/model_dump calls

### Router serialization
The `_to_detail` helper in `routers/applications.py` builds the stage list manually:
```python
base["stages"] = [
    {"id": s.id, "application_id": s.application_id, "name": s.name,
     "order": s.order, "created_at": s.created_at}
    for s in app.stages
]
```
This dict must be updated to include `"notes": s.notes` — otherwise the new `ApplicationStageOut.notes` field will always be `None` in API responses even after the model is correctly updated.

## Frontend

### Types (`frontend/src/types/index.ts`)
- `Application` interface: `notes_markdown: string | null` → `notes: string | null`
- `ApplicationStage` interface: add `notes?: string | null`

### API client (`frontend/src/api/applications.ts`)
- `saveNotes`: rename both the function parameter and the request body field from `notes_markdown` to `notes`
- Add `saveStageNotes(appId: number, stageId: number, notes: string): Promise<ApplicationStage>`

### New component: `WysiwygEditor`
- **File:** `frontend/src/components/notes/WysiwygEditor.tsx`
- **Library:** `@tiptap/react` + `@tiptap/starter-kit`
- **Supported formats:** Bold, Italic, Bullet list, Ordered list, Heading (H2, H3)
- **Props:** `value: string`, `onBlur: (html: string) => void`, `placeholder?: string`
- Calls `onBlur` when editor loses focus
- Replaces `MarkdownEditor` entirely; `MarkdownEditor` component is deleted

### New component: `StageNotesPanel`
- **File:** `frontend/src/components/applications/StageNotesPanel.tsx`
- **Props:** `stage: ApplicationStage`, `applicationId: number`, `onSaved: (updatedStage: ApplicationStage) => void`
- Displays stage name as heading
- Contains `WysiwygEditor` initialized with `stage.notes ?? ""`
- On blur: calls `saveStageNotes`, on success calls `onSaved(updatedStage)`, shows toast on error
- `onSaved` allows the parent to update its local `application.stages` array so re-selecting the stage does not show stale content

### New component: `CommonNotesPanel`
- **File:** `frontend/src/components/applications/CommonNotesPanel.tsx`
- **Props:** `applicationId: number`, `initialValue: string | null`
- Title: "공통 메모" with subtitle "기업 문화, 근무 방식 등"
- Contains `WysiwygEditor`
- On blur: calls `saveNotes`, shows toast on error

### `ApplicationDetailPage` layout change

```
Left column (lg:col-span-1):
  1. StageTimeline  ← gains onStageSelect(stageId: number) callback
  2. CommonNotesPanel

Right column (lg:col-span-2):
  StageNotesPanel  ← shows selected stage; defaults to current_stage_id
  (if selectedStage is null): show empty state — "단계를 선택하면 노트를 작성할 수 있어요"
```

State in `ApplicationDetailPage`:
```typescript
const [selectedStageId, setSelectedStageId] = useState<number | null>(
  application.current_stage_id ?? null
);
const selectedStage = application.stages?.find(s => s.id === selectedStageId) ?? null;
```

When `StageNotesPanel.onSaved(updatedStage)` fires, update the local `application` state:
```typescript
setApplication(prev => prev ? {
  ...prev,
  stages: prev.stages?.map(s => s.id === updatedStage.id ? updatedStage : s)
} : prev);
```
This keeps `selectedStage` fresh without a full re-fetch.

Update `application.notes_markdown` reference (line 84) → `application.notes`.

### `StageTimeline` change

`StageTimeline` currently uses a single internal `selectedStageId` for two purposes: (1) highlighting the selected stage pill and (2) choosing the transition target. These must be separated:

- **Keep** internal `transitionTargetId` state (renamed from `selectedStageId`) — controls which stage is the target for the transition API call. This remains purely internal to `StageTimeline`.
- **Add** `onStageSelect?: (stageId: number) => void` prop — called when the user clicks a stage pill (in addition to setting `transitionTargetId`).
- **Add** `selectedStageId?: number | null` prop — the parent-controlled highlight for notes display. `StageTimeline` renders both the transition highlight (`transitionTargetId`) and the notes-selection highlight (`selectedStageId`) independently if they differ.

In practice the user clicks a stage pill → both `transitionTargetId` (internal) and `selectedStageId` (parent) update. They are kept separate because the transition target is transient UI state while notes selection is page-level state.

### `StageEditModal` change
- `ApplicationStage` type now has `notes?: string | null`
- Before calling delete API: if `stage.notes` is truthy, show confirmation — "이 단계의 노트도 함께 삭제됩니다. 계속할까요?"
- If notes is empty/null/undefined, delete immediately without dialog

### `ApplicationForm`
No change needed — `ApplicationForm` does not include a notes field.

## Dependencies

```
@tiptap/react
@tiptap/starter-kit
```

Both are MIT-licensed and framework-agnostic.

## Testing

### Backend
- `test_stages.py`: add tests for `PATCH /{id}/stages/{stage_id}/notes` — set notes, overwrite notes, 404 on unknown stage
- `test_applications.py`: verify `notes` field returned (not `notes_markdown`) in detail/list responses
- Migration test: verify idempotent rename — run migration twice, assert `notes` exists and `notes_markdown` absent on `applications`; assert `notes` exists on `application_stages`

### Frontend (manual)
- Enter notes for a stage → blur → reload page → notes persist
- Click different stages in timeline → right panel updates to that stage's notes
- Enter common notes → blur → reload → persists
- Delete a stage with notes → confirmation dialog appears → cancel keeps stage → confirm deletes
- Delete a stage without notes → no dialog, deletes immediately
- Open detail page when `current_stage_id` is null → right panel shows empty state message
