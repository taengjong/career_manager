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
- If `notes_markdown` column exists on `applications`: copy to `notes`, then drop `notes_markdown`
- If `notes` already exists on `applications`: skip
- If `notes` column is absent on `application_stages`: add it

## Backend

### Model changes
- `ApplicationStage.notes: Mapped[str | None]` — new nullable Text column
- `Application.notes_markdown` renamed to `Application.notes`

### Schema changes
- `ApplicationStageOut`: add `notes: str | None`
- `ApplicationDetail`: `notes_markdown` → `notes`
- New schema: `StageNotesUpdate` — `{ notes: str }`

### New endpoint
```
PATCH /applications/{id}/stages/{stage_id}/notes
Body:    StageNotesUpdate { notes: str }
Returns: ApplicationStageOut
Auth:    none (same as rest of app)
```

### Existing endpoint change
`PATCH /applications/{id}` — accepts `notes` field (was `notes_markdown`) for updating common notes. No other changes needed.

### CRUD
- `crud/stages.py`: add `update_stage_notes(db, stage_id, notes) -> ApplicationStage`
- `crud/applications.py`: rename `notes_markdown` → `notes` in create/update helpers

## Frontend

### New component: `WysiwygEditor`
- **File:** `frontend/src/components/notes/WysiwygEditor.tsx`
- **Library:** `@tiptap/react` + `@tiptap/starter-kit`
- **Supported formats:** Bold, Italic, Bullet list, Ordered list, Heading (H2, H3)
- **Props:** `value: string`, `onChange?: (html: string) => void`, `onBlur?: (html: string) => void`, `placeholder?: string`
- Auto-saves on blur (calls `onBlur`)
- Replaces `MarkdownEditor` entirely; `MarkdownEditor` component is deleted

### New component: `StageNotesPanel`
- **File:** `frontend/src/components/applications/StageNotesPanel.tsx`
- **Props:** `stage: ApplicationStage`, `applicationId: number`, `onSaved?: () => void`
- Displays stage name as heading
- Contains `WysiwygEditor` initialized with `stage.notes`
- On blur: calls `PATCH /applications/{id}/stages/{stage_id}/notes`, shows toast on error

### New component: `CommonNotesPanel`
- **File:** `frontend/src/components/applications/CommonNotesPanel.tsx`
- **Props:** `applicationId: number`, `initialValue: string | null`
- Title: "공통 메모" with subtitle "기업 문화, 근무 방식 등"
- Contains `WysiwygEditor`
- On blur: calls `PATCH /applications/{id}` with `{ notes: value }`, shows toast on error

### `ApplicationDetailPage` layout change
```
Left column (lg:col-span-1):
  1. StageTimeline  ← gains onStageSelect(stageId: number) callback
  2. CommonNotesPanel

Right column (lg:col-span-2):
  StageNotesPanel  ← shows selected stage; defaults to current_stage_id
```

Selected stage state: `useState<number | null>` initialized to `application.current_stage_id`.

### `StageTimeline` change
- Add `onStageSelect?: (stageId: number) => void` prop
- Clicking a stage row calls `onStageSelect(stage.id)` in addition to existing behavior
- Highlight the selected stage (not just the current stage)

### `StageEditModal` change
- Before calling delete API for a stage: check if `stage.notes` is non-empty (truthy)
- If non-empty: show confirmation dialog — "이 단계의 노트도 함께 삭제됩니다. 계속할까요?"
- If empty or user confirms: proceed with delete as before

### `ApplicationForm` change
- Replace `MarkdownEditor` with `WysiwygEditor` for the notes field (if present in form)

## Dependencies

```
@tiptap/react
@tiptap/starter-kit
```

Both are MIT-licensed and framework-agnostic.

## Testing

### Backend
- `test_stages.py`: add tests for `PATCH /{id}/stages/{stage_id}/notes` — set notes, overwrite notes, 404 on unknown stage
- `test_applications.py`: verify `notes` field returned (not `notes_markdown`) in detail response
- Migration test: verify idempotent rename of `notes_markdown` → `notes`

### Frontend (manual)
- Enter notes for a stage → blur → reload page → notes persist
- Click different stages in timeline → right panel updates
- Enter common notes → blur → reload → persists
- Delete a stage with notes → confirmation dialog appears
- Delete a stage without notes → no dialog, deletes immediately
