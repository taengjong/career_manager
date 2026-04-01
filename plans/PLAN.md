# Kanban Card Three-Dot Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a ⋮ menu button to the top-right of each KanbanCard that opens a dropdown with 수정 (edit) and 삭제 (delete) actions.

**Architecture:** `KanbanCard` gains a local dropdown menu with `onEdit`/`onDelete` callbacks. `KanbanColumn` threads those callbacks from `KanbanBoard`. `KanbanBoard` owns modal state (`editingId`, `deletingId`) and renders `ApplicationForm` for editing and a local `ConfirmDeleteDialog` for deletion.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, @dnd-kit (drag isolation requires `onPointerDown` stopPropagation), Headless UI (ApplicationForm already uses Dialog), Zustand (`deleteApplication`, `updateApplication` in store)

**Spec:** `docs/superpowers/specs/2026-04-01-kanban-card-menu-design.md`

---

## File Map

| File | Change |
|------|--------|
| `frontend/src/components/kanban/KanbanCard.tsx` | Add ⋮ button, dropdown, `menuRef`, outside-click handler, `onEdit`/`onDelete` props |
| `frontend/src/components/kanban/KanbanColumn.tsx` | Add `onEdit`/`onDelete` props, forward to KanbanCard |
| `frontend/src/components/kanban/KanbanBoard.tsx` | Add `editingId`/`deletingId` state, `ApplicationForm` modal, `ConfirmDeleteDialog`, pass callbacks |

---

## Task 1: Add ⋮ button and dropdown to KanbanCard

**Files:**
- Modify: `frontend/src/components/kanban/KanbanCard.tsx`

**Context:**
- The card div has `{...listeners}` spread on it. dnd-kit attaches on `pointerdown`, so the button must call `e.stopPropagation()` on `onPointerDown` — not just `onClick`.
- The dropdown's outside-click handler uses `menuRef.current?.contains(e.target)` to avoid a race condition where the same pointerdown event that opens the menu immediately closes it via the document listener.
- The card root div needs `relative` class for the absolutely-positioned button and dropdown.

Current `KanbanCard.tsx`:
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
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const stageLabel = application.status === "탈락" && application.current_stage_name
    ? `${application.current_stage_name}에서 탈락`
    : (application.current_stage_name ?? "—");
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}
      className="bg-white rounded-lg p-3 shadow-sm border border-gray-100 cursor-grab hover:shadow-md transition-shadow"
      onClick={() => navigate(`/applications/${application.id}`)}>
      <p className="font-semibold text-gray-900 text-sm">{application.company_name}</p>
      <p className="text-xs text-gray-500 mt-0.5">{application.position}</p>
      <div className="flex items-center justify-between mt-2">
        <StageBadge label={stageLabel} status={application.status} />
        <p className="text-xs text-gray-400">{format(new Date(application.apply_date), "M/d", { locale: ko })}</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 1: Replace KanbanCard.tsx with the new implementation**

Write this complete file:

```tsx
// frontend/src/components/kanban/KanbanCard.tsx
import { useState, useRef, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  application: Application;
  onEdit: () => void;
  onDelete: () => void;
}

export default function KanbanCard({ application, onEdit, onDelete }: Props) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: application.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const stageLabel = application.status === "탈락" && application.current_stage_name
    ? `${application.current_stage_name}에서 탈락`
    : (application.current_stage_name ?? "—");

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [menuOpen]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="relative bg-white rounded-lg p-3 shadow-sm border border-gray-100 cursor-grab hover:shadow-md transition-shadow"
      onClick={() => navigate(`/applications/${application.id}`)}
    >
      {/* ⋮ menu button */}
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
        className="absolute top-2 right-2 p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 leading-none"
        aria-label="메뉴"
      >
        ⋮
      </button>

      {/* Dropdown */}
      {menuOpen && (
        <div
          ref={menuRef}
          className="absolute top-6 right-2 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[80px]"
        >
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onEdit(); }}
            className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            수정
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}
            className="w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
          >
            삭제
          </button>
        </div>
      )}

      <p className="font-semibold text-gray-900 text-sm pr-6">{application.company_name}</p>
      <p className="text-xs text-gray-500 mt-0.5">{application.position}</p>
      <div className="flex items-center justify-between mt-2">
        <StageBadge label={stageLabel} status={application.status} />
        <p className="text-xs text-gray-400">{format(new Date(application.apply_date), "M/d", { locale: ko })}</p>
      </div>
    </div>
  );
}
```

Key changes vs original:
- Added `onEdit`/`onDelete` props
- Added `menuOpen` state and `menuRef`
- Added `useEffect` outside-click handler (ref-based, avoids race condition)
- Added `relative` to card div class
- Added `pr-6` to company name paragraph (space for ⋮ button)
- Added ⋮ button (absolute top-right, `onPointerDown` stops propagation)
- Added dropdown div (conditionally rendered, wrapped in `menuRef`)

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: Errors about `KanbanCard` missing `onEdit`/`onDelete` props in KanbanColumn (will be fixed in Task 2) — NOT errors within KanbanCard.tsx itself

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/kanban/KanbanCard.tsx
git commit -m "feat: add three-dot menu button and dropdown to KanbanCard"
```

---

## Task 2: Thread onEdit/onDelete through KanbanColumn

**Files:**
- Modify: `frontend/src/components/kanban/KanbanColumn.tsx`

**Context:**
- `KanbanColumn` renders `KanbanCard`. After Task 1, `KanbanCard` requires `onEdit` and `onDelete` — TypeScript errors until `KanbanColumn` passes them.
- `KanbanColumn` doesn't own state; it just receives and forwards the callbacks.

Current `KanbanColumn.tsx`:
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

- [ ] **Step 1: Write the updated KanbanColumn.tsx**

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
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
}

export default function KanbanColumn({ status, applications, onEdit, onDelete }: Props) {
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
            <KanbanCard
              key={app.id}
              application={app}
              onEdit={() => onEdit(app.id)}
              onDelete={() => onDelete(app.id)}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: Errors about `KanbanColumn` missing `onEdit`/`onDelete` in KanbanBoard (will be fixed in Task 3) — NOT errors within KanbanColumn.tsx itself

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/kanban/KanbanColumn.tsx
git commit -m "feat: thread onEdit/onDelete props through KanbanColumn"
```

---

## Task 3: Add edit modal and delete confirmation to KanbanBoard

**Files:**
- Modify: `frontend/src/components/kanban/KanbanBoard.tsx`

**Context:**

`KanbanBoard` currently:
- Imports: `useState`, `DndContext`, `KanbanColumn`, `RejectionModal`, `useApplicationStore`, `toast`
- State: `pendingRejection: Application | null`
- Renders `KanbanColumn` without `onEdit`/`onDelete` (TypeScript error after Task 2)

New additions:
- `editingId: number | null` — which application is being edited
- `deletingId: number | null` — which application is pending deletion
- `deleteApplication` from store (already exists: `(id: number) => Promise<void>`)
- `ApplicationForm` import from `../applications/ApplicationForm`
- Local `ConfirmDeleteDialog` function component (defined at bottom of same file)

`ApplicationForm` signature:
```typescript
interface Props {
  isOpen: boolean;
  onClose: () => void;
  editTarget?: Application;
}
```
It calls `onClose()` internally after a successful save — no `onSaved` callback needed.

- [ ] **Step 1: Write the updated KanbanBoard.tsx**

```tsx
// frontend/src/components/kanban/KanbanBoard.tsx
import { useState } from "react";
import { DndContext, closestCorners, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES } from "../../types";
import KanbanColumn from "./KanbanColumn";
import RejectionModal from "./RejectionModal";
import ApplicationForm from "../applications/ApplicationForm";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
}

export default function KanbanBoard({ applications }: Props) {
  const { updateStatus, deleteApplication } = useApplicationStore();
  const [pendingRejection, setPendingRejection] = useState<Application | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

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

    try {
      await updateStatus(app.id, { status: targetStatus });
      toast.success(`${app.company_name} → ${targetStatus}`);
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
            <KanbanColumn
              key={status}
              status={status}
              applications={byStatus[status]}
              onEdit={(id) => setEditingId(id)}
              onDelete={(id) => setDeletingId(id)}
            />
          ))}
        </div>
      </DndContext>

      <RejectionModal
        isOpen={!!pendingRejection}
        companyName={pendingRejection?.company_name ?? ""}
        onConfirm={handleRejectionConfirm}
        onCancel={() => setPendingRejection(null)}
      />

      <ApplicationForm
        isOpen={editingId !== null}
        onClose={() => setEditingId(null)}
        editTarget={applications.find((a) => a.id === editingId)}
      />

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
    </>
  );
}

// Local helper — no new file needed
function ConfirmDeleteDialog({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  // Component is unmounted by onConfirm (sets deletingId=null on both success/error)
  // so setIsDeleting(false) is intentionally absent
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-lg p-6 w-72">
        <p className="text-sm text-gray-800 mb-4">정말 삭제하시겠습니까?</p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            취소
          </button>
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

- [ ] **Step 2: Verify TypeScript compiles with no errors**

Run: `cd frontend && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Verify deleteApplication exists in the store**

Run: `grep -n "deleteApplication" frontend/src/store/applicationStore.ts`
Expected: At least one line with the function definition

- [ ] **Step 4: Start dev server and manually verify**

Run: `cd frontend && npm run dev` (or confirm already running at http://localhost:5173)

Manual checks (all must pass):
1. Hover over a kanban card — ⋮ button visible at top-right
2. Click ⋮ → dropdown shows 수정 / 삭제
3. Click outside dropdown → dropdown closes
4. Click card body (not ⋮) → navigates to detail page (existing behavior intact)
5. Drag a card → drag works normally; clicking ⋮ does NOT start a drag
6. Click ⋮ → 수정 → ApplicationForm modal opens with existing data pre-filled
7. Edit a field and save → card updates on board, modal closes
8. Click ⋮ → 삭제 → confirmation dialog: "정말 삭제하시겠습니까?"
9. Click 취소 → dialog closes, card still there
10. Click ⋮ → 삭제 → 삭제 (confirm) → card removed from board

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/kanban/KanbanBoard.tsx
git commit -m "feat: add edit modal and delete confirmation to KanbanBoard"
```
