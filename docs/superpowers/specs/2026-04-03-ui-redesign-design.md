# UI Redesign — Full Design Spec

## Goal

Replace the current flat dark purple theme with a Zinc + Sky Blue design system featuring selective glassmorphism, status-tinted kanban columns, and a compact text-only sidebar.

## Background

The existing dark theme (merged from `feature/dark-theme`) only changed colours from light to dark. The user wants a genuine visual redesign: different colour palette, proper depth and atmosphere, sidebar rework, and layout improvements on the dashboard.

---

## Design System

### Colour Palette

| Token | Value | Usage |
|---|---|---|
| `bg-base` | `#090909` | Page background |
| `bg-gradient` | `linear-gradient(135deg, #090909 0%, #0c0e14 50%, #090c12 100%)` | Main page backgrounds |
| `bg-card` | `rgba(255,255,255,0.03)` | Glass card backgrounds |
| `border-card` | `rgba(255,255,255,0.08)` | Glass card borders |
| `bg-surface` | `#0e0e14` | Modal / form panel backgrounds |
| `border-surface` | `rgba(255,255,255,0.06)` | Subtle dividers |
| `text-primary` | `#f4f4f5` | Headings, values |
| `text-secondary` | `#a1a1aa` | Body text, labels |
| `text-muted` | `#52525b` | Placeholder, metadata |
| `accent` | `#60a5fa` | Interactive elements (was `#818cf8` indigo) |
| `accent-dim` | `rgba(96,165,250,0.10)` | Active backgrounds |
| `accent-border` | `rgba(96,165,250,0.20)` | Highlighted borders |
| `status-active` | `#60a5fa` | 진행중 |
| `status-pass` | `#34d399` | 합격 |
| `status-fail` | `#f87171` | 탈락 |

### Ambient Glow

Each main page has 1–2 absolutely-positioned blurred blobs that create a subtle background atmosphere:
- Dashboard: Sky Blue blob top-right, Emerald blob bottom-left
- Applications (kanban): Sky Blue blob top, no second blob (columns provide colour)
- Detail page: Sky Blue blob, subtle only

Blobs use `pointer-events:none`, `z-index:0`, `filter:blur(40–60px)`, opacity ≤ 8%.

### Typography

No font change. Tailwind defaults. Key changes:
- Section headings: `text-sm font-semibold tracking-wide text-zinc-400 uppercase` for section labels
- Page titles: `text-xl font-bold text-[#f4f4f5]`
- Stat numbers: `text-3xl font-bold` (was `text-3xl`)

---

## Component Specs

### Sidebar

**Before:** `w-56`, emoji icons + Korean labels, indigo active colour.

**After:**
- Width: `w-[200px]` (slightly narrower than current `w-56 = 224px`)
- Background: `rgba(255,255,255,0.02)` glass panel with `border-r border-[rgba(255,255,255,0.06)]`
- Logo / app name: two-line `Career\nManager`, `text-xs font-black text-[#f4f4f5]`, bottom border `border-b border-[rgba(255,255,255,0.06)]`
- Nav items: English text only — **Dashboard**, **Applications** — no icons, no emoji
- Active state: `bg-[rgba(96,165,250,0.10)] text-[#60a5fa] border-l-2 border-[#60a5fa]`
- Inactive state: `text-[#3f3f46] hover:text-[#a1a1aa] hover:bg-[rgba(255,255,255,0.03)]`

### Dashboard Layout

**Before:** Left 1/3 stats column, right 2/3 feed.

**After:** Two rows:
1. **Top row** — 4 stat cards in a single `grid grid-cols-4` row:
   - Total: neutral glass card
   - 진행중: sky-blue tinted glass (`bg-[rgba(96,165,250,0.07)] border-[rgba(96,165,250,0.18)]`)
   - 합격: emerald tinted glass (`bg-[rgba(52,211,153,0.06)] border-[rgba(52,211,153,0.15)]`)
   - 탈락: red tinted glass (`bg-[rgba(248,113,113,0.05)] border-[rgba(248,113,113,0.12)]`)
   - Stat label: `text-xs uppercase tracking-wider text-[#52525b]`
   - Stat number: `text-3xl font-bold` coloured per status (total: `text-[#f4f4f5]`)
2. **Bottom row** — two equal panels side by side:
   - Upcoming Interviews (left): date in `text-[#60a5fa] font-semibold`, company/position in `text-[#a1a1aa]`
   - Recent Activity (right): glow dot per status colour + action text

### Kanban Board

**Columns:**
- 진행중: `bg-[rgba(96,165,250,0.04)] border border-[rgba(96,165,250,0.14)]`
- 합격: `bg-[rgba(52,211,153,0.04)] border border-[rgba(52,211,153,0.12)]`
- 탈락: `bg-[rgba(248,113,113,0.03)] border border-[rgba(248,113,113,0.10)]`
- Column header: glow dot (5×5 px, `box-shadow: 0 0 6px <status-colour>`) + status label coloured per status + count badge with matching tint

**Cards (glass):**
- Background: `bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)]`
- Hover: `hover:border-[rgba(255,255,255,0.14)] hover:bg-[rgba(255,255,255,0.05)]`
- Company: `text-sm font-semibold text-[#f4f4f5]`
- Position: `text-xs text-[#52525b]`
- Stage indicator: 4×4 px glow dot in stage colour + stage name in matching colour
- Date: `text-xs text-[#3f3f46]`

### Application Table (List View)

- Filter pills: active → `border-[#3b82f6] bg-[rgba(96,165,250,0.10)] text-[#60a5fa]` (was indigo)
- Table rows: `divide-y divide-[rgba(255,255,255,0.04)]`, hover `hover:bg-[rgba(255,255,255,0.02)]`
- Status badges: tinted glass matching the kanban column colours
- No other structural changes

### Application Detail Page

- Back / Edit buttons: Sky Blue hover instead of indigo
- Stage timeline panel: `bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.06)]` (lighter glass)
- Stage transition buttons: Sky Blue active, neutral inactive
- History timeline dot: `bg-[#3b82f6]`
- Rejection panel: red tint, unchanged structure

### Modals & Forms

**Glass rule:** Forms and modals stay **flat dark** (no backdrop-filter). Only colour tokens change.

- Modal panel: `bg-[#0e0e14] border border-[rgba(255,255,255,0.08)]`
- Input fields: `bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] text-[#f4f4f5]`
- Focus ring: `focus:ring-[#60a5fa]` (was `#818cf8`)
- Primary button: `bg-[#3b82f6] hover:bg-[#2563eb]` (was `bg-indigo-600`)
- Cancel button: `text-[#71717a] hover:bg-[rgba(255,255,255,0.04)]`

### WysiwygEditor

- Toolbar background: `bg-[rgba(255,255,255,0.02)] border-b border-[rgba(255,255,255,0.06)]`
- Active toolbar button: `bg-[rgba(96,165,250,0.15)] text-[#60a5fa]` (was indigo)
- Editor area: `bg-[rgba(255,255,255,0.02)]`

---

## Scope

All files touched:

| File | Change |
|---|---|
| `frontend/src/styles/globals.css` | Background gradient on body/#root, remove indigo CSS var |
| `frontend/src/components/layout/Sidebar.tsx` | Narrow, English labels, Sky Blue active, glass panel |
| `frontend/src/components/layout/AppShell.tsx` | Background wrapper |
| `frontend/src/types/index.ts` | STATUS_COLORS updated to new tinted glass tokens |
| `frontend/src/components/dashboard/StatsCards.tsx` | 4-col grid layout, tinted stat cards |
| `frontend/src/components/dashboard/UpcomingInterviews.tsx` | Sky Blue dates, panel style |
| `frontend/src/components/dashboard/RecentActivity.tsx` | Glow dots, panel style |
| `frontend/src/pages/DashboardPage.tsx` | New two-row layout, ambient blobs |
| `frontend/src/components/kanban/KanbanColumn.tsx` | Status-tinted column backgrounds |
| `frontend/src/components/kanban/KanbanCard.tsx` | Glass cards, glow dot stage indicator |
| `frontend/src/components/kanban/KanbanBoard.tsx` | ConfirmDeleteDialog panel style |
| `frontend/src/components/kanban/RejectionModal.tsx` | Panel, input styles |
| `frontend/src/pages/ApplicationsPage.tsx` | Tab style, Sky Blue accent |
| `frontend/src/components/table/ApplicationTable.tsx` | Filter pills, badge styles |
| `frontend/src/components/applications/ApplicationForm.tsx` | Input, button colours |
| `frontend/src/components/applications/StageEditModal.tsx` | Panel, input, button styles |
| `frontend/src/components/applications/StageTimeline.tsx` | Panel, buttons, dot colours |
| `frontend/src/components/applications/StageNotesPanel.tsx` | Panel style |
| `frontend/src/components/applications/CommonNotesPanel.tsx` | Panel style |
| `frontend/src/components/applications/StageBadge.tsx` | Glass tint tokens |
| `frontend/src/components/notes/WysiwygEditor.tsx` | Toolbar, active button colours |
| `frontend/src/pages/ApplicationDetailPage.tsx` | Back/edit buttons, ambient blob |

---

## Out of Scope

- No new features or behaviour changes
- No new pages or routes
- No font changes
- No `backdrop-filter` / blur on forms or modals (performance + readability)
- No CSS variable refactor — continue using Tailwind arbitrary values directly
