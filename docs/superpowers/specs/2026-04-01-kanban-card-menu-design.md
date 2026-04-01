# Kanban Card Three-Dot Menu (수정/삭제) Design

## Overview

Add a `⋮` button to the top-right of each KanbanCard. Clicking it opens a small dropdown with 수정 and 삭제 actions. 수정 opens `ApplicationForm` in a modal; 삭제 shows a confirmation dialog before calling `deleteApplication`.

---

## Architecture

### State ownership

`KanbanBoard` owns modal state — `editingId: number | null` and `deletingId: number | null`. This follows the existing pattern where `KanbanBoard` already manages `RejectionModal` state. `KanbanCard` stays a lean display component that calls `onEdit` / `onDelete` callbacks.

### Drag isolation

dnd-kit attaches its drag listener on `pointerdown`. To prevent the ⋮ button from accidentally starting a drag, the button must call `e.stopPropagation()` on `onPointerDown` (not just `onClick`).

---

## Components

### KanbanCard

**New props:**
```typescript
onEdit: () => void;
onDelete: () => void;
```

**New local state:**
```typescript
const [menuOpen, setMenuOpen] = useState(false);
```

**⋮ button (absolute top-right):**
```tsx
<button
  onPointerDown={(e) => e.stopPropagation()}
  onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
  className="absolute top-2 right-2 p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
>
  ⋮
</button>
```

**Dropdown (rendered when `menuOpen`):**
```tsx
{menuOpen && (
  <div className="absolute top-6 right-2 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[80px]">
    <button onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onEdit(); }}
      className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50">
      수정
    </button>
    <button onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}
      className="w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
      삭제
    </button>
  </div>
)}
```

**Close on outside click:**
```typescript
useEffect(() => {
  if (!menuOpen) return;
  const handler = () => setMenuOpen(false);
  document.addEventListener("pointerdown", handler);
  return () => document.removeEventListener("pointerdown", handler);
}, [menuOpen]);
```

Card root div needs `position: relative` (`relative` class).

---

### KanbanBoard

**New state:**
```typescript
const [editingId, setEditingId] = useState<number | null>(null);
const [deletingId, setDeletingId] = useState<number | null>(null);
```

**Pass callbacks to KanbanCard:**
```tsx
<KanbanCard
  key={app.id}
  application={app}
  onEdit={() => setEditingId(app.id)}
  onDelete={() => setDeletingId(app.id)}
/>
```

**Edit modal** (rendered when `editingId !== null`):
```tsx
{editingId !== null && (
  <ApplicationFormModal
    applicationId={editingId}
    onClose={() => setEditingId(null)}
    onSaved={() => { setEditingId(null); /* refresh */ }}
  />
)}
```

`ApplicationForm` already supports edit mode — wrap it in the same `<Dialog>` pattern used elsewhere (Headless UI).

**Delete confirmation dialog** (rendered when `deletingId !== null`):
```tsx
{deletingId !== null && (
  <ConfirmDialog
    message="정말 삭제하시겠습니까?"
    onConfirm={() => { deleteApplication(deletingId); setDeletingId(null); }}
    onCancel={() => setDeletingId(null)}
  />
)}
```

`ConfirmDialog` is a small inline component (no new file needed — defined in `KanbanBoard.tsx` or as a tiny local function component).

---

## Data flow

```
User clicks ⋮ → menuOpen=true (KanbanCard local state)
User clicks 수정 → menuOpen=false, onEdit() → editingId=app.id (KanbanBoard state)
ApplicationForm opens with existing data → user saves → updateApplication() → editingId=null

User clicks 삭제 → menuOpen=false, onDelete() → deletingId=app.id (KanbanBoard state)
ConfirmDialog shown → user confirms → deleteApplication(deletingId) → deletingId=null
```

---

## Files Changed

| File | Change |
|------|--------|
| `frontend/src/components/kanban/KanbanCard.tsx` | Add ⋮ button, dropdown, `onEdit`/`onDelete` props |
| `frontend/src/components/kanban/KanbanBoard.tsx` | Add `editingId`/`deletingId` state, edit modal, delete confirmation, pass callbacks |

No new files required. `ApplicationForm` and `deleteApplication` are reused as-is.

---

## Testing (manual)

- ⋮ 버튼 클릭 → 드롭다운 표시 (드래그 시작 안됨)
- 드롭다운 외부 클릭 → 닫힘
- 수정 클릭 → ApplicationForm 모달 열림, 기존 데이터 표시
- 저장 → 카드 내용 업데이트, 모달 닫힘
- 삭제 클릭 → 확인 다이얼로그 표시
- 확인 → 카드 삭제됨
- 취소 → 아무 변화 없음
- 카드 본체 클릭 → 상세 페이지로 이동 (기존 동작 유지)
- 카드 드래그 → 정상 동작 (⋮ 버튼 영역 드래그는 드래그 시작 안됨)
