# Default Stages (합격/탈락) + Kanban Bug Fixes Design

## Overview

Three changes in one delivery:

1. **Kanban Bug Fix A** — Allow dragging cards back to 진행중 from 합격/탈락 columns.
2. **Kanban Bug Fix B** — Fix drop detection when a card is dragged over another card inside a column (not just the column header area).
3. **Default Stages** — Add "합격" and "탈락" as the 5th and 6th default stages. Transitioning to them auto-updates `application.status`. Transitioning to "탈락" prompts for a rejection reason first. Transitioning from a terminal stage back to any non-terminal stage resets `status` to "진행중".

---

## Bug Fix A: Allow revert to 진행중

### Root Cause

Two layers block the revert:

1. `KanbanBoard.tsx` explicitly blocks drags to 진행중:
   ```typescript
   if (targetStatus === "진행중") {
     toast.error("ApplicationForm에서 상태를 변경해주세요");
     return;
   }
   ```
2. `crud/applications.py` `update_status` has a guard (lines 112–113):
   ```python
   if application.status in ("합격", "탈락") and data.status not in ("합격", "탈락"):
       raise ValueError("역전환: ...")
   ```
3. `StatusUpdate` schema (backend) and type (frontend) only accept `"합격" | "탈락"`.

### Fix

**Backend** (`backend/app/schemas/application.py`):
```python
status: Literal["진행중", "합격", "탈락"]
```

**Backend** (`backend/app/crud/applications.py`) — `update_status`:
- Remove the early-return guard (lines 112–113) that blocks transitions from 합격/탈락 to 진행중.
- When reverting to 진행중, clear `rejection_reason`:
```python
def update_status(db, app_id, data):
    application = get_application(db, app_id)
    if not application:
        return None
    application.status = data.status
    if data.status == "진행중":
        application.rejection_reason = None
    elif data.status == "탈락":
        application.rejection_reason = data.rejection_reason
    elif data.status == "합격":
        application.rejection_reason = None
    db.commit()
    db.refresh(application)
    return application
```

**Frontend** (`frontend/src/types/index.ts`):
```typescript
export interface StatusUpdate {
  status: ApplicationStatus;  // "진행중" | "합격" | "탈락"
  rejection_reason?: string | null;
}
```

**Frontend** (`frontend/src/components/kanban/KanbanBoard.tsx`):
Remove the `진행중` block. Dragging to 진행중 calls `updateStatus(app.id, { status: "진행중" })` directly — no modal needed.

Note: `RejectionModal.tsx` is **not changed** — it is still used for kanban drag-to-탈락 exactly as before.

---

## Bug Fix B: Drop detection over cards

### Root Cause

`@dnd-kit` sets `over.id` to the draggable item's ID when a card is dropped *on top of another card*, not on the empty column area. Card IDs are numbers; column IDs are strings ("진행중", "합격", "탈락"). The current code does:

```typescript
const targetStatus = over.id as ApplicationStatus;
if (!APPLICATION_STATUSES.includes(targetStatus)) return;  // silently drops when over.id is a card ID
```

When a column already has 2+ cards, the column's empty area is small, so most drops land on a card and are silently ignored.

### Fix

**Frontend** (`frontend/src/components/kanban/KanbanBoard.tsx`):
Resolve target status from either a column ID or a card ID:

```typescript
const overIdStr = String(over.id);
const targetStatus: ApplicationStatus | undefined =
  APPLICATION_STATUSES.includes(overIdStr as ApplicationStatus)
    ? (overIdStr as ApplicationStatus)
    : applications.find((a) => a.id === Number(over.id))?.status;

if (!targetStatus) return;
```

---

## Default Stages: 합격 / 탈락

### Data Model

No schema change. Stages are existing `ApplicationStage` rows.

`DEFAULT_STAGES` in `backend/app/models/application.py`:
```python
DEFAULT_STAGES = ["서류", "1차 면접", "2차 면접", "입사 준비", "합격", "탈락"]
```

**Existing applications** already have 4 stages and are unaffected — `create_default_stages` only runs at app creation time, not retroactively.

### Backend: Auto-status on transition

`transition_stage` lives in **`backend/app/crud/applications.py`** (not `crud/stages.py`).

**`backend/app/schemas/stage_history.py`** — add optional `rejection_reason` to `StageTransition`:
```python
class StageTransition(BaseModel):
    stage_id: int
    entered_at: date
    memo: str | None = None
    rejection_reason: str | None = None
```

**`backend/app/crud/applications.py`** — `transition_stage`, after updating `current_stage_id`, add status logic:
```python
stage = db.query(ApplicationStage).filter(ApplicationStage.id == data.stage_id).first()
if stage:
    if stage.name == "합격":
        application.status = "합격"
        application.rejection_reason = None
    elif stage.name == "탈락":
        application.status = "탈락"
        application.rejection_reason = data.rejection_reason
    else:
        # Non-terminal stage: reset status to 진행중 if currently terminal
        if application.status in ("합격", "탈락"):
            application.status = "진행중"
            application.rejection_reason = None
```

This handles the edge case where a user transitions back from 합격/탈락 to an earlier stage (e.g., 1차 면접) — the status resets to 진행중.

`rejection_reason` is **not** stored on `StageHistory` and is not displayed in the stage history timeline. It is only stored on the `Application` model (existing column).

### Frontend: StageTransition type

**`frontend/src/types/index.ts`** — add `rejection_reason` to `StageTransition`:
```typescript
export interface StageTransition {
  stage_id: number;
  entered_at: string;
  memo?: string;
  rejection_reason?: string | null;
}
```

### Frontend: StageTimeline — 탈락 modal

`StageTimeline` needs a local `rejectionPending` state. When the user clicks "전환" and `transitionTargetId` points to a stage named "탈락":
1. Set `rejectionPending = true` — renders an inline input panel inside StageTimeline
2. User enters optional rejection reason and confirms
3. Call `api.transition(...)` with `rejection_reason`

**`rejectionPending` state** (boolean):
```typescript
const [rejectionPending, setRejectionPending] = useState(false);
const [rejectionReason, setRejectionReason] = useState("");
```

**Updated `handleTransition`**:
```typescript
const handleTransition = async () => {
  if (!transitionTargetId || transitionTargetId === application.current_stage_id) {
    toast.error("현재 단계와 동일합니다");
    return;
  }
  const targetStage = stages.find((s) => s.id === transitionTargetId);
  if (targetStage?.name === "탈락" && !rejectionPending) {
    setRejectionPending(true);
    return;
  }
  setIsSubmitting(true);
  try {
    await api.transition(application.id, {
      stage_id: transitionTargetId,
      entered_at: enteredAt,
      memo: memo || undefined,
      rejection_reason: targetStage?.name === "탈락" ? rejectionReason || undefined : undefined,
    });
    setRejectionPending(false);
    setRejectionReason("");
    // ... existing success handling (toast, onTransition())
  } finally {
    setIsSubmitting(false);
  }
};
```

**Rejection input panel** (rendered conditionally inside StageTimeline JSX, above the transition button):
```tsx
{rejectionPending && (
  <div className="mt-3 p-3 bg-red-50 rounded-lg border border-red-200">
    <p className="text-xs text-red-700 font-medium mb-2">탈락 사유 (선택)</p>
    <textarea
      value={rejectionReason}
      onChange={(e) => setRejectionReason(e.target.value)}
      rows={2}
      placeholder="탈락 사유를 입력하세요..."
      className="w-full text-sm border border-red-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-red-400"
    />
    <div className="flex justify-end gap-2 mt-2">
      <button
        onClick={() => { setRejectionPending(false); setRejectionReason(""); }}
        className="text-xs text-gray-500 hover:text-gray-700"
      >
        취소
      </button>
      <button
        onClick={handleTransition}
        className="text-xs bg-red-500 text-white px-3 py-1.5 rounded-lg hover:bg-red-600"
      >
        탈락 확인
      </button>
    </div>
  </div>
)}
```

---

## Files Changed

| File | Change |
|------|--------|
| `backend/app/models/application.py` | Add "합격", "탈락" to `DEFAULT_STAGES` |
| `backend/app/schemas/application.py` | `StatusUpdate.status` → accept "진행중" too |
| `backend/app/schemas/stage_history.py` | Add `rejection_reason: str \| None` to `StageTransition` |
| `backend/app/crud/applications.py` | `update_status`: remove revert guard, clear rejection_reason on revert to 진행중; `transition_stage`: auto-update status for 합격/탈락/non-terminal stages |
| `backend/tests/test_stages.py` | Add tests (see below) |
| `frontend/src/types/index.ts` | `StatusUpdate.status` → `ApplicationStatus`; add `rejection_reason` to `StageTransition` |
| `frontend/src/components/kanban/KanbanBoard.tsx` | Remove 진행중 block; fix over.id resolution |
| `frontend/src/components/applications/StageTimeline.tsx` | Add rejectionPending state + rejection panel for 탈락 transition |
| `frontend/src/components/kanban/RejectionModal.tsx` | **Not changed** — still used for kanban drag-to-탈락 |

---

## Testing

### Backend (automated)
- `test_transition_to_합격_sets_status` — transition to 합격 stage → `status == "합격"`, `rejection_reason == None`
- `test_transition_to_탈락_sets_status_and_reason` — transition to 탈락 stage with reason → `status == "탈락"`, `rejection_reason` saved
- `test_transition_to_non_terminal_resets_status` — set status to 합격, then `transition_stage` to 서류 → `status == "진행중"`, `rejection_reason == None`
- `test_transition_to_non_terminal_stage_no_status_change` — transition to 서류 when status is 진행중 → status unchanged
- `test_update_status_revert_to_진행중_clears_rejection_reason` — set status to 탈락 with reason, then revert → `rejection_reason == None`
- `test_update_status_accepts_진행중` — `PATCH /status` with `{"status": "진행중"}` returns 200

### Frontend (manual)
- Drag 합격 card → 진행중 column → card moves back, status updates
- Drag card to column with 3+ cards → drop succeeds
- Detail page: select 합격 stage → click 전환 → status changes to 합격
- Detail page: select 탈락 stage → click 전환 → rejection panel appears → confirm → status changes to 탈락
- Detail page: cancel 탈락 from rejection panel → nothing changes
- Detail page: when status is 합격, select 서류 stage → click 전환 → status resets to 진행중
