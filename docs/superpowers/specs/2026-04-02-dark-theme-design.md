# Dark Theme UI Redesign

## Overview

Replace the current light-themed UI (white backgrounds, indigo/gray Tailwind defaults) with a dark theme matching the approved mockup. Approach: direct Tailwind class replacement per component. No light/dark toggle — permanently dark.

---

## Color Palette

All colors applied as Tailwind arbitrary values (`bg-[#13131f]`, `text-[#f0f0fa]`, etc.) or existing Tailwind dark utilities where equivalent.

| Token | Hex | Usage |
|-------|-----|-------|
| `bg-page` | `#0d0d14` | Page / main area background |
| `bg-sidebar` | `#0f0f17` | Sidebar background |
| `bg-card` | `#13131f` | Section cards, stat cards, column headers |
| `bg-item` | `#16161f` | Kanban cards, table rows, inner panels |
| `border` | `#1e1e2e` | All borders and dividers |
| `border-inner` | `#25253a` | Card inner borders |
| `text-primary` | `#f0f0fa` | Headings, company names, primary labels |
| `text-secondary` | `#9090b8` | Subtitles, positions, descriptions |
| `text-muted` | `#7070a0` | Dates, meta, placeholder text |
| `text-label` | `#8888aa` | Uppercase section labels |
| `accent-blue` | `#3b9eff` | 진행중 status, blue highlights |
| `accent-purple` | `#9d7eff` | Stage badges, total count |
| `accent-green` | `#10d48e` | 합격 status |
| `accent-red` | `#ff5c5c` | 탈락 status |
| `btn-primary` | `#4f46e5` | Primary action buttons (indigo-600) |

---

## STATUS_COLORS Update

`frontend/src/types/index.ts` — `STATUS_COLORS` drives `StageBadge` and `StatsCards`. Replace with dark variants:

```typescript
export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  진행중: "bg-[rgba(59,158,255,0.2)] text-[#3b9eff]",
  합격:  "bg-[rgba(16,212,142,0.2)] text-[#10d48e]",
  탈락:  "bg-[rgba(255,92,92,0.2)]  text-[#ff5c5c]",
};
```

This cascades to `StageBadge` and `StatsCards` without touching those files.

---

## Global CSS

`frontend/src/index.css` — override body/root background so no white flash:

```css
body {
  background: #0d0d14;
  color: #f0f0fa;
}

#root {
  background: #0d0d14;
}
```

Remove or reset existing `--bg`, `--text` CSS variable defaults (they're from the Vite template and not used by app components).

---

## Component Changes

### Layout

**`AppShell.tsx`**
- `bg-gray-50` → `bg-[#0d0d14]`

**`Sidebar.tsx`**
- `bg-gray-900` → `bg-[#0f0f17]`
- `text-indigo-400` (logo) → `text-[#818cf8]` (keep indigo-ish, already fine)
- Active link: `bg-indigo-600` → keep as-is (indigo-600 = `#4f46e5` matches palette)
- Inactive link: `text-gray-400` → `text-[#888899]`, `hover:bg-gray-800` → `hover:bg-[#1a1a28]`

---

### Dashboard

**`DashboardPage.tsx`**
- Page wrapper: `bg-gray-50` / `bg-white` → `bg-[#0d0d14]`
- Section headings: `text-gray-900` → `text-[#f0f0fa]`
- Subtext: `text-gray-500` → `text-[#7070a0]`

**`StatsCards.tsx`**
- Card wrapper: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- "전체 지원" label: `text-gray-500` → `text-[#8888aa]`
- Number: `text-gray-900` → `text-[#f0f0fa]`
- Status badge numbers: `text-gray-900` → `text-[#f0f0fa]`

**`RecentActivity.tsx`**
- Card: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Title: `text-gray-900` → `text-[#f0f0fa]`
- Company/position text: `text-gray-900` / `text-gray-500` → `text-[#f0f0fa]` / `text-[#9090b8]`
- Empty state: `text-gray-400` → `text-[#5a5a80]`
- Dividers / timeline dots: `bg-gray-200` / `border-gray-200` → `bg-[#1e1e2e]` / `border-[#1e1e2e]`

**`UpcomingInterviews.tsx`**
- Same pattern as RecentActivity: white card → `bg-[#13131f]`, gray borders/text → dark equivalents

---

### Kanban

**`KanbanColumn.tsx`**
- Column background: currently per-status `bg-blue-50` / `bg-green-50` / `bg-red-50` → uniform `bg-[#11111c]`
- Column border: add `border border-[#1e1e2e]`
- Header text colors:
  - 진행중: `text-blue-700` → `text-[#3b9eff]`
  - 합격: `text-green-700` → `text-[#10d48e]`
  - 탈락: `text-red-700` → `text-[#ff5c5c]`
- Count badge: `text-gray-400` → per-status colored badge (see palette)

**`KanbanCard.tsx`**
- Card: `bg-white border-gray-100` → `bg-[#16161f] border-[#25253a]`
- Company name: `text-gray-900` → `text-[#f0f0fa]`
- Position: `text-gray-500` → `text-[#9090b8]`
- Date: `text-gray-400` → `text-[#5a5a80]`
- Menu dot: `text-gray-400` → `text-[#5a5a80]`
- Hover: `hover:shadow-md` → `hover:border-[#404060]`
- Dropdown: `bg-white border-gray-200` → `bg-[#1e1e2e] border-[#33334a]`
- Dropdown items: `hover:bg-gray-50` → `hover:bg-[#25253a]`

**`KanbanBoard.tsx`** (ConfirmDeleteDialog)
- Dialog overlay: `bg-black/30` → `bg-black/60`
- Dialog box: `bg-white` → `bg-[#16161f] border border-[#25253a]`
- Text: `text-gray-800` → `text-[#e2e2ef]`
- Cancel button: `text-gray-500` → `text-[#7070a0]`

**`RejectionModal.tsx`**
- Dialog panel: `bg-white` → `bg-[#16161f] border border-[#25253a]`
- Title/label: `text-gray-900` / `text-gray-500` → `text-[#f0f0fa]` / `text-[#9090b8]`
- Textarea: `border-gray-300 bg-white` → `border-[#33334a] bg-[#11111c] text-[#e2e2ef]`
- Cancel: `text-gray-500` → `text-[#7070a0]`

---

### Application List

**`ApplicationsPage.tsx`**
- Page bg / header: `bg-gray-50` / `bg-white` → `bg-[#0d0d14]` / `bg-[#13131f]`
- Headings/labels: → dark palette equivalents

**`ApplicationTable.tsx`**
- Table wrapper: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Header row: `bg-gray-50 text-gray-500` → `bg-[#0f0f17] text-[#8888aa]`
- Body rows: `text-gray-900` / `text-gray-500` → `text-[#f0f0fa]` / `text-[#9090b8]`
- Row dividers: `divide-gray-200` → `divide-[#1e1e2e]`
- Hover: `hover:bg-gray-50` → `hover:bg-[#1a1a28]`

**`ApplicationForm.tsx`**
- Dialog panel: `bg-white` → `bg-[#16161f]`
- Labels: `text-gray-700` → `text-[#c0c0d8]`
- Inputs: `border-gray-300 bg-white text-gray-900` → `border-[#33334a] bg-[#11111c] text-[#f0f0fa]`
- Input focus: `focus:ring-indigo-500` → keep (indigo matches palette)
- Select: same as inputs
- Error text: `text-red-600` → `text-[#ff5c5c]`

---

### Application Detail

**`ApplicationDetailPage.tsx`**
- Page bg: → `bg-[#0d0d14]`
- Card panels: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Headings/labels/values: → dark palette

**`StageTimeline.tsx`**
- Panel: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Stage buttons (inactive): `border-gray-200 text-gray-500` → `border-[#33334a] text-[#7070a0]`
- Stage buttons (selected): `border-indigo-600 bg-indigo-50 text-indigo-700` → `border-[#4f46e5] bg-[rgba(79,70,229,0.12)] text-[#818cf8]`
- Date input / textarea: → `bg-[#11111c] border-[#33334a] text-[#f0f0fa]`
- Timeline dot: `bg-indigo-400` → `bg-[#4f46e5]`
- Timeline line: `border-gray-200` → `border-[#1e1e2e]`
- History stage name: `text-gray-400` → `text-[#7070a0]`
- Rejection panel: `bg-red-50 border-red-200` → `bg-[rgba(255,92,92,0.08)] border-[rgba(255,92,92,0.3)]`

**`StageEditModal.tsx`**
- Same modal pattern as ApplicationForm / RejectionModal

**`StageBadge.tsx`**
- No change needed — driven by `STATUS_COLORS` in types

**`CommonNotesPanel.tsx` / `StageNotesPanel.tsx`**
- Panel: `bg-white border-gray-200` → `bg-[#13131f] border-[#1e1e2e]`
- Headings/labels: → dark palette
- Tiptap editor area: `bg-white border-gray-200` → `bg-[#11111c] border-[#1e1e2e]`
- Editor toolbar buttons: `bg-gray-100 text-gray-700` → `bg-[#1e1e2e] text-[#9090b8]`

---

## Files Changed

| File | Change type |
|------|-------------|
| `frontend/src/types/index.ts` | `STATUS_COLORS` update |
| `frontend/src/index.css` | body/root background |
| `frontend/src/components/layout/AppShell.tsx` | bg |
| `frontend/src/components/layout/Sidebar.tsx` | nav colors |
| `frontend/src/pages/DashboardPage.tsx` | page bg/text |
| `frontend/src/components/dashboard/StatsCards.tsx` | card/text |
| `frontend/src/components/dashboard/RecentActivity.tsx` | card/text |
| `frontend/src/components/dashboard/UpcomingInterviews.tsx` | card/text |
| `frontend/src/components/kanban/KanbanColumn.tsx` | column bg/colors |
| `frontend/src/components/kanban/KanbanCard.tsx` | card/dropdown |
| `frontend/src/components/kanban/KanbanBoard.tsx` | ConfirmDeleteDialog |
| `frontend/src/components/kanban/RejectionModal.tsx` | modal |
| `frontend/src/pages/ApplicationsPage.tsx` | page bg |
| `frontend/src/components/table/ApplicationTable.tsx` | table |
| `frontend/src/components/applications/ApplicationForm.tsx` | modal/inputs |
| `frontend/src/pages/ApplicationDetailPage.tsx` | page/cards |
| `frontend/src/components/applications/StageTimeline.tsx` | timeline/inputs |
| `frontend/src/components/applications/StageEditModal.tsx` | modal |
| `frontend/src/components/notes/WysiwygEditor.tsx` | editor area |
| `frontend/src/components/applications/CommonNotesPanel.tsx` | panel |
| `frontend/src/components/applications/StageNotesPanel.tsx` | panel |

`StageBadge.tsx` — no change (driven by `STATUS_COLORS`).

---

## Out of Scope

- Light/dark toggle
- Tiptap editor's internal ProseMirror styles (handled separately in `WysiwygEditor.tsx` via editor CSS, not Tailwind)
- Backend changes
