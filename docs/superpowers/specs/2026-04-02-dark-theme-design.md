# Dark Theme UI Redesign

## Overview

Replace the current light-themed UI (white backgrounds, indigo/gray Tailwind defaults) with a dark theme matching the approved mockup. Approach: direct Tailwind class replacement per component. No light/dark toggle — permanently dark.

---

## Color Palette

All colors applied as Tailwind arbitrary values (`bg-[#13131f]`, `text-[#f0f0fa]`, etc.) or existing Tailwind utilities where equivalent.

| Token | Hex | Usage |
|-------|-----|-------|
| `bg-page` | `#0d0d14` | Page / main area background |
| `bg-sidebar` | `#0f0f17` | Sidebar background |
| `bg-card` | `#13131f` | Section cards, stat cards |
| `bg-item` | `#16161f` | Kanban cards, table rows, modal panels |
| `bg-sunken` | `#11111c` | Inputs, textarea, editor body |
| `border` | `#1e1e2e` | All borders and dividers |
| `border-inner` | `#25253a` | Card inner borders, input borders |
| `border-subtle` | `#33334a` | Input focus, active borders |
| `text-primary` | `#f0f0fa` | Headings, company names, primary labels |
| `text-secondary` | `#9090b8` | Subtitles, positions, descriptions |
| `text-muted` | `#7070a0` | Dates, meta, placeholders |
| `text-label` | `#8888aa` | Uppercase section labels, table headers |
| `text-dimmed` | `#5a5a80` | Timeline dots, menu dots |
| `accent-blue` | `#3b9eff` | 진행중 status, primary highlights |
| `accent-purple` | `#9d7eff` | Stage badges, total count |
| `accent-indigo` | `#818cf8` | Selected states, indigo accents |
| `accent-green` | `#10d48e` | 합격 status |
| `accent-red` | `#ff5c5c` | 탈락 status |
| `btn-primary` | `#4f46e5` | Primary action buttons (indigo-600) |

---

## STATUS_COLORS Update

`frontend/src/types/index.ts` — `STATUS_COLORS` drives `StageBadge` (when `status` prop is present) and `StatsCards`. Replace with dark variants. Note: `진행중` changes from amber to blue as part of this migration.

```typescript
export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  진행중: "bg-[rgba(59,158,255,0.2)] text-[#3b9eff]",
  합격:  "bg-[rgba(16,212,142,0.2)] text-[#10d48e]",
  탈락:  "bg-[rgba(255,92,92,0.2)]  text-[#ff5c5c]",
};
```

---

## Global CSS

**`frontend/src/styles/globals.css`** — this is the actual CSS entry point imported by `main.tsx`. Add dark background/color overrides after the existing `@tailwind` directives:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --primary: #4F46E5;
  --accent: #7C3AED;
}

body {
  background: #0d0d14;
  color: #f0f0fa;
}

#root {
  background: #0d0d14;
}
```

`index.css` and `App.css` are not imported by the app and need no changes.

---

## Component Changes

### Layout

**`AppShell.tsx`**
- `bg-gray-50` → `bg-[#0d0d14]`

**`Sidebar.tsx`**
- `bg-gray-900` → `bg-[#0f0f17]`
- Logo `text-indigo-400` → `text-[#818cf8]`
- Active link: `bg-indigo-600 text-white` → keep (indigo-600 = `#4f46e5` matches palette)
- Inactive link: `text-gray-400` → `text-[#888899]`
- Inactive hover: `hover:bg-gray-800 hover:text-white` → `hover:bg-[#1a1a28] hover:text-[#f0f0fa]`

---

### Dashboard

**`DashboardPage.tsx`**
- Page wrapper background: `bg-gray-50` / white → `bg-[#0d0d14]`
- Section headings: `text-gray-900` → `text-[#f0f0fa]`
- Subtext / loading: `text-gray-500` / `text-gray-400` → `text-[#7070a0]`

**`StatsCards.tsx`**
- Card wrapper: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- "전체 지원" label: `text-gray-500` → `text-[#8888aa]`
- Number: `text-gray-900` → `text-[#f0f0fa]`
- Status badge numbers: `text-gray-900` → `text-[#f0f0fa]`

**`RecentActivity.tsx`**
- Card: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Title: `font-semibold text-gray-900` → `text-[#f0f0fa]`
- Item hover: `hover:bg-gray-50` → `hover:bg-[#1a1a28]`
- Timeline dot: `bg-indigo-400` → `bg-[#818cf8]`
- Company name: `font-medium` (inherits gray-700) → `text-[#f0f0fa]`
- Action text: `text-gray-700` → `text-[#9090b8]`
- Timestamp: `text-gray-400` → `text-[#5a5a80]`
- Empty state: `text-gray-400` → `text-[#5a5a80]`

**`UpcomingInterviews.tsx`**
- Card: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Title: `text-gray-900` → `text-[#f0f0fa]`
- Item hover: `hover:bg-gray-50` → `hover:bg-[#1a1a28]`
- Company name: `text-gray-900` → `text-[#f0f0fa]`
- Position: `text-gray-500` → `text-[#9090b8]`
- Interview date: `text-amber-600` → `text-[#3b9eff]` (blue accent — upcoming event highlight)
- Empty state: `text-gray-400` → `text-[#5a5a80]`

---

### Kanban

**`KanbanColumn.tsx`**
- Column bg: `bg-blue-50` / `bg-green-50` / `bg-red-50` → uniform `bg-[#11111c]`
- Add `border border-[#1e1e2e]` to column wrapper
- Divider border: add `border-b border-[#1e1e2e]` to column header
- Column title colors:
  - 진행중 `text-blue-700` → `text-[#3b9eff]`
  - 합격 `text-green-700` → `text-[#10d48e]`
  - 탈락 `text-red-700` → `text-[#ff5c5c]`
- Count (currently plain `text-gray-400`) → per-status colored badge:
  - 진행중: `bg-[rgba(59,158,255,0.2)] text-[#3b9eff]`
  - 합격: `bg-[rgba(16,212,142,0.2)] text-[#10d48e]`
  - 탈락: `bg-[rgba(255,92,92,0.2)] text-[#ff5c5c]`
  - Add `px-2 py-0.5 rounded-full text-xs font-semibold` to the count span

**`KanbanCard.tsx`**
- Card: `bg-white border-gray-100` → `bg-[#16161f] border-[#25253a]`
- Card hover: `hover:shadow-md` → `hover:border-[#404060]`
- Company name: `text-gray-900` → `text-[#f0f0fa]`
- Position: `text-gray-500` → `text-[#9090b8]`
- Date: `text-gray-400` → `text-[#5a5a80]`
- Menu dot: `text-gray-400` → `text-[#5a5a80]`
- Menu button hover: `hover:bg-gray-100` → `hover:bg-[#1e1e2e]`
- Dropdown container: `bg-white border-gray-200` → `bg-[#1e1e2e] border-[#33334a]`
- Dropdown 수정 item hover: `hover:bg-gray-50` → `hover:bg-[#25253a]`
- Dropdown 삭제 item: `text-red-600 hover:bg-red-50` → `text-[#ff5c5c] hover:bg-[rgba(255,92,92,0.1)]`

**`KanbanBoard.tsx`** (ConfirmDeleteDialog)
- Overlay: `bg-black/30` → `bg-black/60`
- Dialog box: `bg-white` → `bg-[#16161f] border border-[#25253a]`
- Message text: `text-gray-800` → `text-[#e2e2ef]`
- Cancel button: `text-gray-500` → `text-[#7070a0]`

**`RejectionModal.tsx`**
- Dialog panel: `bg-white` → `bg-[#16161f] border border-[#25253a]`
- Title: `text-gray-900` → `text-[#f0f0fa]`
- Description: `text-gray-500` → `text-[#9090b8]`
- Textarea: `border-gray-300` → `border-[#33334a] bg-[#11111c] text-[#f0f0fa]`
- Cancel: `text-gray-500` → `text-[#7070a0]`

---

### Application List

**`ApplicationsPage.tsx`**
- Page wrapper: `p-6` background → `bg-[#0d0d14]`
- Heading: `text-gray-900` → `text-[#f0f0fa]`
- Loading state: `text-gray-400` → `text-[#7070a0]`
- Tab list wrapper: `bg-gray-100` → `bg-[#13131f]`
- Tab selected: `bg-white text-gray-900 shadow-sm` → `bg-[#25253a] text-[#f0f0fa]`
- Tab unselected: `text-gray-500 hover:text-gray-700` → `text-[#7070a0] hover:text-[#9090b8]`

**`ApplicationTable.tsx`**
- Filter button active: `border-indigo-600 bg-indigo-50 text-indigo-700` → `border-[#4f46e5] bg-[rgba(79,70,229,0.15)] text-[#818cf8]`
- Filter button inactive: `border-gray-200 text-gray-500 hover:border-gray-400` → `border-[#33334a] text-[#7070a0] hover:border-[#5a5a80]`
- Empty state: `text-gray-400` → `text-[#7070a0]`
- Table header: `border-b border-gray-200 text-gray-500` → `border-b border-[#1e1e2e] text-[#8888aa]`
- Table body divider: `divide-y divide-gray-100` → `divide-y divide-[#1e1e2e]`
- Row hover: `hover:bg-gray-50` → `hover:bg-[#1a1a28]`
- Company name: `text-gray-900` → `text-[#f0f0fa]`
- Position: `text-gray-600` → `text-[#9090b8]`
- Date: `text-gray-500` → `text-[#7070a0]`
- 수정 button: `text-gray-400 hover:text-indigo-600` → `text-[#5a5a80] hover:text-[#818cf8]`
- 삭제 button: `text-gray-400 hover:text-red-500` → `text-[#5a5a80] hover:text-[#ff5c5c]`
- `StageBadge` without status (current stage column): uses fallback color — see StageBadge section below

**`ApplicationForm.tsx`**
- Dialog panel: `bg-white` → `bg-[#16161f]`
- Title: `text-gray-900` → `text-[#f0f0fa]`
- Labels: `text-gray-700` → `text-[#c0c0d8]`
- Inputs/selects: `border-gray-300 bg-white text-gray-900` → `border-[#33334a] bg-[#11111c] text-[#f0f0fa]`
- Placeholder text inherits `text-muted` from browser; override with `placeholder:text-[#5a5a80]`
- Input focus ring: `focus:ring-indigo-500` → keep (indigo matches palette)
- Error text: `text-red-600` → `text-[#ff5c5c]`
- Cancel: `text-gray-700` → `text-[#9090b8]`

---

### Application Detail

**`ApplicationDetailPage.tsx`**
- Page background: inherit from AppShell (`#0d0d14`)
- Loading state: `text-gray-400` → `text-[#7070a0]`
- Back button: `text-gray-400 hover:text-gray-600` → `text-[#5a5a80] hover:text-[#9090b8]`
- Company name: `text-gray-900` → `text-[#f0f0fa]`
- Position: `text-gray-500` → `text-[#9090b8]`
- "단계 편집" button: `text-gray-400 hover:text-indigo-600 border-gray-200 hover:border-indigo-300` → `text-[#5a5a80] hover:text-[#818cf8] border-[#33334a] hover:border-[#4f46e5]`
- No-stage-selected placeholder: `bg-white border-gray-200 text-gray-400` → `bg-[#13131f] border-[#1e1e2e] text-[#5a5a80]`

**`StageTimeline.tsx`**
- Panel: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Panel title: `text-gray-900` → `text-[#f0f0fa]`
- Stage buttons (inactive): `border-gray-200 text-gray-500 hover:border-gray-400` → `border-[#33334a] text-[#7070a0] hover:border-[#5a5a80]`
- Stage buttons (selected by transitionTargetId): `border-indigo-600 bg-indigo-50 text-indigo-700` → `border-[#4f46e5] bg-[rgba(79,70,229,0.12)] text-[#818cf8]`
- Stage buttons (selectedStageId highlight): `border-indigo-300 bg-indigo-50/50 text-indigo-600` → `border-[#4f46e5]/50 bg-[rgba(79,70,229,0.06)] text-[#818cf8]/80`
- Date input: `border-gray-300` → `border-[#33334a] bg-[#11111c] text-[#f0f0fa]`
- Memo textarea: `border-gray-300` → `border-[#33334a] bg-[#11111c] text-[#f0f0fa]`
- Rejection panel: `bg-red-50 border-red-200` → `bg-[rgba(255,92,92,0.08)] border-[rgba(255,92,92,0.3)]`
- Rejection textarea: `border-red-200` → `border-[rgba(255,92,92,0.3)] bg-[#11111c] text-[#f0f0fa]`
- Cancel in rejection: `text-gray-500` → `text-[#7070a0]`
- History section: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- History timeline line: `border-l border-gray-200` → `border-l border-[#1e1e2e]`
- History timeline dot: `bg-indigo-400` → `bg-[#4f46e5]`
- Stage history name: inherited from `StageBadge`
- History date: `text-gray-400` → `text-[#5a5a80]`
- History memo: `text-gray-500` → `text-[#7070a0]`
- Empty history: `text-gray-400` → `text-[#5a5a80]`

**`StageEditModal.tsx`**
- Dialog panel: `bg-white` → `bg-[#16161f]`
- Title: `text-gray-900` → `text-[#f0f0fa]`
- `SortableStageRow` wrapper: `bg-white border-gray-200` → `bg-[#11111c] border-[#33334a]`
- Drag handle: `text-gray-300` → `text-[#5a5a80]`
- Stage name (normal): `text-gray-700` → `text-[#e2e2ef]`
- Stage name (current/active): `text-indigo-700` → `text-[#818cf8]`
- "(현재)" tag: `text-indigo-400` → `text-[#818cf8]/70`
- Inline rename input: `border-indigo-400` → `border-[#4f46e5] bg-transparent text-[#f0f0fa]`
- Delete button (enabled): `text-red-400 hover:text-red-600` → `text-[#ff5c5c] hover:text-[#ff7e7e]`
- Delete button (disabled): `text-gray-200` → `text-[#33334a]`
- New stage name input: `border-gray-300` → `border-[#33334a] bg-[#11111c] text-[#f0f0fa]`
- "+ 추가" button: `bg-indigo-50 text-indigo-700 hover:bg-indigo-100` → `bg-[rgba(79,70,229,0.15)] text-[#818cf8] hover:bg-[rgba(79,70,229,0.25)]`
- Cancel button: `text-gray-700 hover:bg-gray-100` → `text-[#9090b8] hover:bg-[#1e1e2e]`
- Nested `deleteConfirm` dialog:
  - Backdrop: no backdrop currently; add `bg-black/60` overlay
  - Box: `bg-white border-gray-200` → `bg-[#16161f] border-[#25253a]`
  - Title: `text-gray-900` → `text-[#f0f0fa]`
  - Body text: `text-gray-600` → `text-[#9090b8]`
  - Cancel: `text-gray-700 hover:bg-gray-100` → `text-[#9090b8] hover:bg-[#1e1e2e]`

**`StageBadge.tsx`**
- The `status` prop path is handled by `STATUS_COLORS` (no file change needed for that path)
- Fallback (no `status` prop — used for stage history entries and current stage name in table): `"bg-amber-100 text-amber-700"` → `"bg-[rgba(136,136,170,0.2)] text-[#8888aa]"`

**`CommonNotesPanel.tsx` / `StageNotesPanel.tsx`**
- Panel: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Title: `text-gray-900` → `text-[#f0f0fa]`
- Subtext/labels: `text-gray-500` → `text-[#9090b8]`
- Save button: `bg-indigo-600 text-white` → keep
- Auto-save indicator: `text-gray-400` → `text-[#5a5a80]`

**`WysiwygEditor.tsx`**
- Outer border: `border-gray-200` → `border-[#1e1e2e]`
- Toolbar wrapper: `border-b border-gray-100 bg-gray-50` → `border-b border-[#1e1e2e] bg-[#0f0f17]`
- Toolbar divider: `bg-gray-200` → `bg-[#33334a]`
- Toolbar button (inactive): `text-gray-500 hover:bg-gray-100 hover:text-gray-700` → `text-[#7070a0] hover:bg-[#1e1e2e] hover:text-[#9090b8]`
- Toolbar button (active): `bg-indigo-100 text-indigo-700` → `bg-[rgba(79,70,229,0.2)] text-[#818cf8]`
- Editor content area: `text-gray-700` (from prose classes) → override with `text-[#e2e2ef]`; apply `[&_.ProseMirror]:bg-[#11111c]` or set background on the content wrapper
- Placeholder text: `text-gray-400` → `text-[#5a5a80]`

---

## Files Changed

| File | Change |
|------|--------|
| `frontend/src/types/index.ts` | `STATUS_COLORS` update |
| `frontend/src/styles/globals.css` | body/root background |
| `frontend/src/components/layout/AppShell.tsx` | bg |
| `frontend/src/components/layout/Sidebar.tsx` | nav colors |
| `frontend/src/pages/DashboardPage.tsx` | page bg/text |
| `frontend/src/components/dashboard/StatsCards.tsx` | card/text |
| `frontend/src/components/dashboard/RecentActivity.tsx` | card/text/dot |
| `frontend/src/components/dashboard/UpcomingInterviews.tsx` | card/text/date color |
| `frontend/src/components/kanban/KanbanColumn.tsx` | column bg/colors/count badge |
| `frontend/src/components/kanban/KanbanCard.tsx` | card/dropdown/hover states |
| `frontend/src/components/kanban/KanbanBoard.tsx` | ConfirmDeleteDialog |
| `frontend/src/components/kanban/RejectionModal.tsx` | modal/inputs |
| `frontend/src/pages/ApplicationsPage.tsx` | page bg/heading/tabs |
| `frontend/src/components/table/ApplicationTable.tsx` | table/filter buttons/action buttons |
| `frontend/src/components/applications/ApplicationForm.tsx` | modal/inputs |
| `frontend/src/pages/ApplicationDetailPage.tsx` | page/buttons/placeholder |
| `frontend/src/components/applications/StageTimeline.tsx` | timeline/inputs/rejection panel |
| `frontend/src/components/applications/StageEditModal.tsx` | modal/rows/nested dialog |
| `frontend/src/components/applications/StageBadge.tsx` | fallback color only |
| `frontend/src/components/notes/WysiwygEditor.tsx` | toolbar/editor area |
| `frontend/src/components/applications/CommonNotesPanel.tsx` | panel/text |
| `frontend/src/components/applications/StageNotesPanel.tsx` | panel/text |

---

## Out of Scope

- Light/dark toggle
- Backend changes
- `index.css`, `App.css`, `App.tsx` — not used by app components
