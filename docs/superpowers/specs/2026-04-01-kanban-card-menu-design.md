# Kanban Card Three-Dot Menu (수정/삭제) Design

## Overview

Add a `⋮` button to the top-right of each KanbanCard. Clicking it opens a small dropdown with 수정 and 삭제 actions. 수정 opens `ApplicationForm` in a modal; 삭제 shows a confirmation dialog before calling `deleteApplication`.

---

## Architecture

### State ownership

`KanbanBoard` owns modal state — `editingId: number | null` and `deletingId: number | null`. This follows the existing pattern where `KanbanBoard` already manages `RejectionModal` state. `KanbanCard` stays a lean display component that calls `onEdit` / `onDelete` callbacks.

`onEdit`/`onDelete` are threaded: `KanbanBoard` → `KanbanColumn` → `KanbanCard`.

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
const menuRef = useRef<HTMLDivElement>(null);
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

**Dropdown (rendered when `menuOpen`, wrapped in `menuRef`):**
```tsx
{menuOpen && (
  <div ref={menuRef} className="absolute top-6 right-2 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[80px]">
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

**Close on outside click (using ref.contains to avoid race condition):**
```typescript
useEffect(() => {
  if (!menuOpen) return;
  const handler = (e: PointerEvent) => {
    if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
  };
  document.addEventListener("pointerdown", handler);
  return () => document.removeEventListener("pointerdown", handler);
}, [menuOpen]);
```

Card root div needs `position: relative` (`relative` class).

---

### KanbanColumn

**New props:**
```typescript
onEdit: (id: number) => void;
onDelete: (id: number) => void;
```

**Pass to KanbanCard:**
```tsx
<KanbanCard
  key={app.id}
  application={app}
  onEdit={() => onEdit(app.id)}
  onDelete={() => onDelete(app.id)}
/>
```

---

### KanbanBoard

**New state:**
```typescript
const [editingId, setEditingId] = useState<number | null>(null);
const [deletingId, setDeletingId] = useState<number | null>(null);
```

**Pass callbacks to KanbanColumn:**
```tsx
<KanbanColumn
  key={status}
  status={status}
  applications={grouped[status]}
  onEdit={(id) => setEditingId(id)}
  onDelete={(id) => setDeletingId(id)}
/>
```

**Edit modal** — use `ApplicationForm` directly (it owns its own `Dialog`/`Transition` shell):
```tsx
<ApplicationForm
  isOpen={editingId !== null}
  onClose={() => setEditingId(null)}
  editTarget={applications.find((a) => a.id === editingId)}
/>
```

`ApplicationForm` calls `onClose()` after a successful save, so no `onSaved` callback is needed.

**Delete confirmation dialog** (rendered when `deletingId !== null`):

Define a local `ConfirmDeleteDialog` function component at the bottom of `KanbanBoard.tsx` (no new file):

```tsx
function ConfirmDeleteDialog({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-lg p-6 w-72">
        <p className="text-sm text-gray-800 mb-4">정말 삭제하시겠습니까?</p>
        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="text-sm text-gray-500 hover:text-gray-700">취소</button>
          <button
            disabled={isDeleting}
            onClick={async () => { setIsDeleting(true); await onConfirm(); }}
            className="text-sm bg-red-500 text-white px-3 py-1.5 rounded-lg hover:bg-red-600 disabled:opacity-50"
          >
            {isDeleting ? "삭제 중..." : "삭제"}
          </button>
        </div>
      </div>
    </div>
  );
}
```

**Render in KanbanBoard:**
```tsx
{deletingId !== null && (
  <ConfirmDeleteDialog
    onConfirm={async () => {
      try {
        await deleteApplication(deletingId);
        setDeletingId(null);
      } catch {
        toast.error("삭제에 실패했습니다");
        setDeletingId(null);
      }
    }}
    onCancel={() => setDeletingId(null)}
  />
)}
```

---

## Data flow

```
User clicks ⋮ → menuOpen=true (KanbanCard local state)
User clicks 수정 → menuOpen=false, onEdit() → setEditingId(id) (KanbanBoard state)
ApplicationForm opens with editTarget → user saves → onClose() called → editingId=null

User clicks 삭제 → menuOpen=false, onDelete() → setDeletingId(id) (KanbanBoard state)
ConfirmDeleteDialog shown → user confirms → deleteApplication(id) awaited → deletingId=null
```

---

## Files Changed

| File | Change |
|------|--------|
| `frontend/src/components/kanban/KanbanCard.tsx` | Add ⋮ button, dropdown, `menuRef`, outside-click handler, `onEdit`/`onDelete` props |
| `frontend/src/components/kanban/KanbanColumn.tsx` | Add `onEdit`/`onDelete` props, forward to KanbanCard |
| `frontend/src/components/kanban/KanbanBoard.tsx` | Add `editingId`/`deletingId` state, `ApplicationForm` modal, `ConfirmDeleteDialog`, pass callbacks to KanbanColumn |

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
