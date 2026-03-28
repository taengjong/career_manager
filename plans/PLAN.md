# Default Stages (합격/탈락) + Kanban Bug Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 합격/탈락 as default stages with auto-status transitions, fix kanban drag dropping to 진행중, and fix drop detection failing when dragging over existing cards in a column.

**Architecture:** Backend changes first (schemas → CRUD → tests), then frontend changes (types → kanban → stage timeline). Each task is independently testable. The auto-status logic lives in `transition_stage` in `crud/applications.py` — when transitioning to a stage named "합격" or "탈락" the application status is updated in the same DB commit. Reverting to a non-terminal stage resets status to 진행중.

**Tech Stack:** FastAPI + SQLAlchemy 2 + SQLite (backend), React 18 + TypeScript + Tailwind CSS + @dnd-kit (frontend)

**Spec:** `docs/superpowers/specs/2026-03-28-default-stages-kanban-fixes-design.md`

---

## File Map

| File | Change |
|------|--------|
| `backend/app/models/application.py` | Add "합격", "탈락" to `DEFAULT_STAGES` |
| `backend/app/schemas/application.py` | `StatusUpdate.status` → accept "진행중" too |
| `backend/app/schemas/stage_history.py` | Add `rejection_reason: str \| None = None` to `StageTransition` |
| `backend/app/crud/applications.py` | `update_status`: remove revert guard, clear rejection_reason on 진행중; `transition_stage`: auto-update status |
| `backend/tests/test_stages.py` | New tests for auto-status, revert, 진행중 acceptance |
| `frontend/src/types/index.ts` | `StatusUpdate.status` → `ApplicationStatus`; add `rejection_reason` to `StageTransition` |
| `frontend/src/components/kanban/KanbanBoard.tsx` | Remove 진행중 block; fix over.id resolution |
| `frontend/src/components/applications/StageTimeline.tsx` | Add rejectionPending state + 탈락 confirmation panel |

---

## Task 1: Backend schemas

**Files:**
- Modify: `backend/app/schemas/application.py:25-27`
- Modify: `backend/app/schemas/stage_history.py:17-20`

- [ ] **Step 1: Update `StatusUpdate.status` to accept 진행중**

In `backend/app/schemas/application.py`, change line 26:
```python
class StatusUpdate(BaseModel):
    status: Literal["진행중", "합격", "탈락"]
    rejection_reason: str | None = None
```

- [ ] **Step 2: Add `rejection_reason` to `StageTransition`**

In `backend/app/schemas/stage_history.py`, change lines 17–20:
```python
class StageTransition(BaseModel):
    stage_id: int
    entered_at: date
    memo: str | None = None
    rejection_reason: str | None = None
```

- [ ] **Step 3: Run existing tests to confirm no regression**

```bash
cd /path/to/project/backend && python3 -m pytest tests/ -v 2>&1 | tail -15
```
Expected: all 40 tests pass (StatusUpdate("탈락", ...) still works, StageTransition still works)

- [ ] **Step 4: Commit**

```bash
git add backend/app/schemas/application.py backend/app/schemas/stage_history.py
git commit -m "feat: StatusUpdate accepts 진행중; StageTransition adds rejection_reason"
```

---

## Task 2: Backend CRUD — DEFAULT_STAGES + auto-status + revert fix

**Files:**
- Modify: `backend/app/models/application.py:8`
- Modify: `backend/app/crud/applications.py:89-121`

- [ ] **Step 1: Add 합격/탈락 to DEFAULT_STAGES**

In `backend/app/models/application.py`, change line 8:
```python
DEFAULT_STAGES = ["서류", "1차 면접", "2차 면접", "입사 준비", "합격", "탈락"]
```

- [ ] **Step 2: Update `transition_stage` for auto-status**

In `backend/app/crud/applications.py`, replace `transition_stage` (lines 89–103):
```python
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
    # Auto-update status based on stage name
    stage = db.query(ApplicationStage).filter(ApplicationStage.id == data.stage_id).first()
    if stage:
        if stage.name == "합격":
            application.status = "합격"
            application.rejection_reason = None
        elif stage.name == "탈락":
            application.status = "탈락"
            application.rejection_reason = data.rejection_reason
        elif application.status in ("합격", "탈락"):
            # Non-terminal stage: reset to 진행중
            application.status = "진행중"
            application.rejection_reason = None
    db.commit()
    db.refresh(application)
    return application
```

You'll need to add `ApplicationStage` to the imports at the top of `crud/applications.py`. It's already imported:
```python
from app.models.application_stage import ApplicationStage
```
(Verify this import exists — if not, add it.)

- [ ] **Step 3: Update `update_status` — remove guard, handle 진행중**

Replace `update_status` (lines 106–121):
```python
def update_status(db: Session, app_id: int, data: StatusUpdate) -> Application | None:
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

(The old guard `if application.status in ("합격", "탈락") and data.status not in ("합격", "탈락")` is removed entirely.)

- [ ] **Step 4: Run existing tests**

```bash
cd backend && python3 -m pytest tests/ -v 2>&1 | tail -15
```
Expected: **three** tests will now FAIL (expected — all fixed in Task 3):
- `test_list_stages` — expects 4 stages, now gets 6
- `test_create_application_generates_default_stages` — expects 4 stages, now gets 6
- `test_get_application_detail_includes_stages` — expects 4 stages, now gets 6

After Task 1's schema change, one more test already fails:
- `test_patch_status_진행중_returns_422` — now returns 200 instead of 422 (also fixed in Task 3)

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/application.py backend/app/crud/applications.py
git commit -m "feat: add 합격/탈락 to DEFAULT_STAGES; auto-status on transition; allow revert to 진행중"
```

---

## Task 3: Backend tests

**Files:**
- Modify: `backend/tests/test_stages.py`

- [ ] **Step 1: Fix three tests that break due to DEFAULT_STAGES expansion**

**`test_list_stages`** (line 75): change `== 4` to `== 6`
```python
def test_list_stages(db):
    app = _make_app(db)
    result = stage_crud.list_stages(db, app.id)
    assert len(result) == 6
    assert result[0].name == "서류"
    assert result[0].order == 1
```

**`test_create_application_generates_default_stages`** (line 132): update to expect 6 stages:
```python
def test_create_application_generates_default_stages(db):
    data = ApplicationCreate(company_name="라인", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    assert len(app.stages) == 6
    assert app.stages[0].name == "서류"
    assert app.stages[4].name == "합격"
    assert app.stages[5].name == "탈락"
    assert app.current_stage_id == app.stages[0].id
    assert app.status == "진행중"
```

**`test_get_application_detail_includes_stages`** (line 182): change `== 4` to `== 6`:
```python
    assert len(body["stages"]) == 6
```

- [ ] **Step 2: Delete/rewrite `test_patch_status_진행중_returns_422`**

This test (line 238) asserts a 422 response when sending `{"status": "진행중"}`. After Task 1's schema change, this now returns 200. **Delete this test** and replace it with the positive test that's added in Step 3 below (`test_update_status_진행중_via_api`).

- [ ] **Step 3: Update stale docstring on `test_update_status_합격_to_탈락_is_allowed`**

Change the docstring on line 161 from:
```python
"""합격→탈락 is a permitted transition (only 합격/탈락→진행중 is blocked)."""
```
to:
```python
"""합격→탈락 is a permitted transition."""
```

- [ ] **Step 4: Add new tests**

Add these tests after `test_update_status_합격_to_탈락_is_allowed`:

```python
def test_transition_to_합격_stage_sets_status(db):
    data = ApplicationCreate(company_name="카카오", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    합격_stage = next(s for s in app.stages if s.name == "합격")
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=합격_stage.id, entered_at="2026-03-15"
    ))
    assert updated.status == "합격"
    assert updated.rejection_reason is None
    assert updated.current_stage_id == 합격_stage.id


def test_transition_to_탈락_stage_sets_status_and_reason(db):
    data = ApplicationCreate(company_name="네이버", position="프론트", apply_date="2026-03-01")
    app = create_application(db, data)
    탈락_stage = next(s for s in app.stages if s.name == "탈락")
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=탈락_stage.id, entered_at="2026-03-15",
        rejection_reason="서류 탈락"
    ))
    assert updated.status == "탈락"
    assert updated.rejection_reason == "서류 탈락"


def test_transition_to_non_terminal_resets_status(db):
    """Transitioning from 합격/탈락 back to a normal stage resets status to 진행중."""
    data = ApplicationCreate(company_name="토스", position="iOS", apply_date="2026-03-01")
    app = create_application(db, data)
    합격_stage = next(s for s in app.stages if s.name == "합격")
    서류_stage = app.stages[0]
    # First go to 합격
    transition_stage(db, app.id, StageTransition(stage_id=합격_stage.id, entered_at="2026-03-15"))
    # Then revert to 서류
    updated = transition_stage(db, app.id, StageTransition(stage_id=서류_stage.id, entered_at="2026-03-20"))
    assert updated.status == "진행중"
    assert updated.rejection_reason is None


def test_update_status_accepts_진행중(db):
    data = ApplicationCreate(company_name="당근", position="iOS", apply_date="2026-03-01")
    app = create_application(db, data)
    # Move to 탈락
    update_status(db, app.id, StatusUpdate(status="탈락", rejection_reason="서류 탈락"))
    # Revert to 진행중
    updated = update_status(db, app.id, StatusUpdate(status="진행중"))
    assert updated.status == "진행중"
    assert updated.rejection_reason is None


def test_transition_to_non_terminal_stage_no_status_change(db):
    """Transitioning between normal stages when status is 진행중 does NOT change status."""
    data = ApplicationCreate(company_name="쿠팡", position="BE", apply_date="2026-03-01")
    app = create_application(db, data)
    assert app.status == "진행중"
    second_stage = app.stages[1]  # 1차 면접
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=second_stage.id, entered_at="2026-03-10"
    ))
    assert updated.status == "진행중"  # unchanged


def test_update_status_진행중_via_api(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "라인", "position": "백엔드", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    # Move to 탈락
    client.patch(f"/api/v1/applications/{app_id}/status", json={"status": "탈락", "rejection_reason": "서류 탈락"})
    # Revert to 진행중
    r2 = client.patch(f"/api/v1/applications/{app_id}/status", json={"status": "진행중"})
    assert r2.status_code == 200
    assert r2.json()["status"] == "진행중"
    assert r2.json()["rejection_reason"] is None
```

- [ ] **Step 5: Run all tests**

```bash
cd backend && python3 -m pytest tests/ -v 2>&1 | tail -20
```
Expected: all tests pass (39 existing after deleting 1 + 6 new = 45 total)

- [ ] **Step 6: Commit**

```bash
git add backend/tests/test_stages.py
git commit -m "test: add auto-status transition tests and 진행중 revert tests; update stage count assertions"
```

---

## Task 4: Frontend types

**Files:**
- Modify: `frontend/src/types/index.ts:66-69`

- [ ] **Step 1: Update `StatusUpdate` and `StageTransition`**

In `frontend/src/types/index.ts`:

Change `StatusUpdate` (around line 66):
```typescript
export interface StatusUpdate {
  status: ApplicationStatus;
  rejection_reason?: string | null;
}
```

Add `rejection_reason` to the existing `StageTransition` interface (around line 60):
```typescript
export interface StageTransition {
  stage_id: number;
  entered_at: string;
  memo?: string;
  rejection_reason?: string | null;
}
```

- [ ] **Step 2: Build check**

```bash
cd frontend && npm run build 2>&1 | grep -E "error|Error" | head -20
```
Expected: no TypeScript errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/index.ts
git commit -m "feat: update StatusUpdate and StageTransition types for 진행중 revert and rejection_reason"
```

---

## Task 5: Kanban bug fixes

**Files:**
- Modify: `frontend/src/components/kanban/KanbanBoard.tsx`

- [ ] **Step 1: Fix over.id resolution (Bug B)**

Replace the current `handleDragEnd` function in `KanbanBoard.tsx`:

```typescript
const handleDragEnd = async (event: DragEndEvent) => {
  const { active, over } = event;
  if (!over) return;

  // over.id can be a column status string OR a card id (number)
  const overIdStr = String(over.id);
  const targetStatus: ApplicationStatus | undefined =
    APPLICATION_STATUSES.includes(overIdStr as ApplicationStatus)
      ? (overIdStr as ApplicationStatus)
      : applications.find((a) => a.id === Number(over.id))?.status;

  if (!targetStatus) return;

  const app = applications.find((a) => a.id === Number(active.id));
  if (!app || app.status === targetStatus) return;

  if (targetStatus === "탈락") {
    setPendingRejection(app);
    return;
  }

  // 합격 or 진행중
  try {
    await updateStatus(app.id, { status: targetStatus });
    toast.success(`${app.company_name} → ${targetStatus}`);
  } catch {
    toast.error("상태 변경에 실패했습니다");
  }
};
```

Key changes:
- `over.id` resolution: check if it's a column ID first, fall back to finding the card's column
- Removed the `if (targetStatus === "진행중") { toast.error(...); return; }` block
- The 합격/진행중 path is now unified: `{ status: targetStatus }`

- [ ] **Step 2: Build check**

```bash
cd frontend && npm run build 2>&1 | grep -E "error|Error" | head -20
```
Expected: no TypeScript errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/kanban/KanbanBoard.tsx
git commit -m "fix: allow drag-to-진행중 in kanban; fix drop detection over cards in full columns"
```

---

## Task 6: StageTimeline — 탈락 rejection panel

**Files:**
- Modify: `frontend/src/components/applications/StageTimeline.tsx`

- [ ] **Step 1: Add `rejectionPending` and `rejectionReason` state**

After `const [isSubmitting, setIsSubmitting] = useState(false);` (line 26), add:
```typescript
const [rejectionPending, setRejectionPending] = useState(false);
const [rejectionReason, setRejectionReason] = useState("");
```

- [ ] **Step 2: Update `handleTransition`**

Replace the entire `handleTransition` function (lines 28–45):
```typescript
const handleTransition = async () => {
  if (!transitionTargetId || transitionTargetId === application.current_stage_id) {
    toast.error("현재 단계와 동일합니다");
    return;
  }
  const targetStage = stages.find((s) => s.id === transitionTargetId);
  // Intercept 탈락: show rejection panel first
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
    const stageName = targetStage?.name ?? "";
    toast.success(`${stageName} 단계로 이동했습니다`);
    setMemo("");
    setRejectionPending(false);
    setRejectionReason("");
    onTransition();
  } catch {
    toast.error("단계 전환에 실패했습니다");
  } finally {
    setIsSubmitting(false);
  }
};
```

- [ ] **Step 3: Add rejection panel JSX**

Inside the "단계 전환 폼" card, after the `<textarea>` for memo and before the `<button onClick={handleTransition}>`, add:

```tsx
{rejectionPending && (
  <div className="p-3 bg-red-50 rounded-lg border border-red-200">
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
        disabled={isSubmitting}
        className="text-xs bg-red-500 text-white px-3 py-1.5 rounded-lg hover:bg-red-600 disabled:opacity-50"
      >
        {isSubmitting ? "저장 중..." : "탈락 확인"}
      </button>
    </div>
  </div>
)}
```

The existing "단계 변경" button should remain — it handles 합격 and normal stages. Only 탈락 intercepts to show the panel.

- [ ] **Step 4: Build check — zero errors**

```bash
cd frontend && npm run build 2>&1 | grep -E "error|Error" | head -20
```
Expected: no errors

- [ ] **Step 5: Run all backend tests**

```bash
cd backend && python3 -m pytest tests/ -v 2>&1 | tail -10
```
Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/applications/StageTimeline.tsx
git commit -m "feat: add 탈락 rejection panel in StageTimeline; auto-status update on transition"
```

---

## Manual Test Checklist

After all tasks complete, verify in the browser (`npm run dev` + backend running):

- [ ] New application → detail page → 6 stage pills visible (서류 · 1차 면접 · 2차 면접 · 입사 준비 · 합격 · 탈락)
- [ ] Click 합격 → 단계 변경 → status badge changes to 합격, kanban card moves to 합격 column
- [ ] Click 탈락 → 단계 변경 → rejection panel appears → enter reason → 탈락 확인 → status changes
- [ ] Click 탈락 → rejection panel → 취소 → panel disappears, no change
- [ ] Kanban: drag 합격 card to 진행중 → card moves, status resets
- [ ] Kanban: drag card to column with 3+ cards → drop succeeds (not silently ignored)
- [ ] Detail page: when status is 합격, click 서류 → 단계 변경 → status resets to 진행중
