# UI Redesign — Full Design Spec

## Goal

Replace the current flat dark purple theme with a Zinc + Sky Blue design system featuring selective glassmorphism, status-tinted kanban columns, and a compact text-only sidebar.

## Background

The existing dark theme (merged from `feature/dark-theme`) only changed colours from light to dark. The user wants a genuine visual redesign: different colour palette, proper depth and atmosphere, sidebar rework, and layout improvements on the dashboard.

---

## Design System

### Colour Palette

Two sky-blue shades are used deliberately:
- `#60a5fa` (sky-400) — **text, glow, icons, labels, focus rings** (lighter, more readable on dark)
- `#3b82f6` (sky-500) — **solid fill backgrounds, primary buttons, history dots** (more contrast)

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
| `accent-text` | `#60a5fa` | Text, labels, icons (sky-400) |
| `accent-fill` | `#3b82f6` | Buttons, dots, solid fills (sky-500) |
| `accent-dim` | `rgba(96,165,250,0.10)` | Active/hover backgrounds |
| `accent-border` | `rgba(96,165,250,0.20)` | Highlighted borders |
| `status-active` | `#60a5fa` / `#3b82f6` | 진행중 (text: sky-400, fill: sky-500) |
| `status-pass` | `#34d399` | 합격 |
| `status-fail` | `#f87171` | 탈락 |

### STATUS_COLORS (types/index.ts)

Replace the existing `STATUS_COLORS` record with:

```typescript
export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  진행중: "bg-[rgba(96,165,250,0.15)] text-[#60a5fa]",
  합격:   "bg-[rgba(52,211,153,0.15)] text-[#34d399]",
  탈락:   "bg-[rgba(248,113,113,0.12)] text-[#f87171]",
};
```

### StageBadge Fallback

When `status` is `undefined` (unknown/deleted stage), use:
```
bg-[rgba(255,255,255,0.06)] text-[#71717a]
```
(neutral zinc, replaces the old `bg-[rgba(136,136,170,0.2)] text-[#8888aa]`)

### Ambient Glow

Each main page has 1–2 absolutely-positioned `<div>` elements that create a subtle background atmosphere. They are placed inside the page wrapper with `position:absolute`, `pointer-events-none`, `z-index:0`. The content sits at `relative z-10`.

Blob style: a coloured div with `rounded-full` and a background colour using `rgba` with alpha ≤ 0.08 (e.g. `bg-[rgba(96,165,250,0.07)]`). Blur is applied via inline style `filter: blur(60px)` (Tailwind `blur-*` classes only go to `blur-3xl = 64px` which is fine). **No separate CSS `opacity` property is used** — opacity lives entirely in the `rgba` alpha channel.

Placement:
- Dashboard: `w-64 h-64 bg-[rgba(96,165,250,0.07)]` top-right, `w-48 h-48 bg-[rgba(52,211,153,0.05)]` bottom-left
- Applications page: `w-48 h-48 bg-[rgba(96,165,250,0.06)]` top-center
- Detail page: `w-40 h-40 bg-[rgba(96,165,250,0.05)]` top-right

### globals.css

Remove **both** CSS variables (`--primary` and `--accent`) from the `:root` block — they are no longer used once all components switch to Tailwind arbitrary values. Update `body` and `#root` background to the gradient:

```css
body {
  background: linear-gradient(135deg, #090909 0%, #0c0e14 50%, #090c12 100%);
  background-attachment: fixed;
  color: #f4f4f5;
}
#root {
  background: transparent;
}
```

### Typography

No font change. Tailwind defaults. Key changes:
- Section headings: `text-xs font-semibold tracking-widest text-[#52525b] uppercase` for section labels
- Page titles: `text-xl font-bold text-[#f4f4f5]`
- Stat numbers: `text-3xl font-bold` coloured per status

---

## Component Specs

### Sidebar

**Before:** `w-56`, emoji icons + Korean labels, indigo active colour.

**After:**
- Width: `w-[200px]` (slightly narrower than current `w-56 = 224px`)
- Background: `bg-[rgba(255,255,255,0.02)] border-r border-[rgba(255,255,255,0.06)]`
- Logo / app name: two-line `Career\nManager`, `text-xs font-black text-[#f4f4f5] leading-tight`, bottom border `pb-4 mb-4 border-b border-[rgba(255,255,255,0.06)]`
- Nav items: English text only — **Dashboard**, **Applications** — no icons, no emoji
- Active state: `bg-[rgba(96,165,250,0.10)] text-[#60a5fa] border-l-2 border-[#3b82f6] pl-3`
- Inactive state: `text-[#3f3f46] hover:text-[#a1a1aa] hover:bg-[rgba(255,255,255,0.03)] pl-3`

### Dashboard Layout

**Before:** Left 1/3 stats column, right 2/3 feed.

**After:** Two rows inside a `max-w-5xl mx-auto p-6` container:
1. **Top row** — 4 stat cards in a single `grid grid-cols-4 gap-4` row:
   - Total: `bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)]`
   - 진행중: `bg-[rgba(96,165,250,0.07)] border border-[rgba(96,165,250,0.18)]`, number `text-[#60a5fa]`
   - 합격: `bg-[rgba(52,211,153,0.06)] border border-[rgba(52,211,153,0.15)]`, number `text-[#34d399]`
   - 탈락: `bg-[rgba(248,113,113,0.05)] border border-[rgba(248,113,113,0.12)]`, number `text-[#f87171]`
   - Stat label: `text-xs uppercase tracking-widest text-[#52525b]`
   - Stat number: `text-3xl font-bold mt-1`
2. **Bottom row** — `grid grid-cols-2 gap-4`:
   - Upcoming Interviews (left): date in `text-[#60a5fa] font-semibold`, company/position in `text-[#a1a1aa]`
   - Recent Activity (right): glow dot + action text

### Recent Activity — Glow Dot Colour

`RecentActivity` receives `stats.recent_activity` items which have an `action` string but no `status` field. Derive dot colour from the action string:
- Contains `"합격"` → `#34d399` (emerald)
- Contains `"탈락"` → `#f87171` (red)
- Anything else (서류, 면접, 전환 etc.) → `#60a5fa` (sky-400)

Apply glow via inline style: `style={{ boxShadow: '0 0 6px <colour>' }}` on the dot `<div>`.

### Kanban Board

**Columns:**
- 진행중: `bg-[rgba(96,165,250,0.04)] border border-[rgba(96,165,250,0.14)]`
- 합격: `bg-[rgba(52,211,153,0.04)] border border-[rgba(52,211,153,0.12)]`
- 탈락: `bg-[rgba(248,113,113,0.03)] border border-[rgba(248,113,113,0.10)]`

Column header glow dot: 5×5 px `rounded-full` div, background = status colour, inline style `boxShadow: '0 0 6px <status-colour>'`. Example for 진행중:
```tsx
<div
  className="w-[5px] h-[5px] rounded-full bg-[#60a5fa]"
  style={{ boxShadow: '0 0 6px #60a5fa' }}
/>
```

Count badge: `text-xs px-1.5 rounded bg-[rgba(<status-rgb>,0.15)] text-[<status-colour>]`

**Cards (glass):**
- Background: `bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)]`
- Hover: `hover:border-[rgba(255,255,255,0.14)] hover:bg-[rgba(255,255,255,0.05)]`
- Company: `text-sm font-semibold text-[#f4f4f5]`
- Position: `text-xs text-[#52525b]`
- Stage indicator: 4×4 px glow dot (same pattern as column header, but smaller) + stage name in `text-xs` matching stage colour. Stage colour = current stage's status colour (진행중 → sky, 합격 → emerald, 탈락 → red, otherwise sky as default).
- Date: `text-xs text-[#3f3f46]`

### Application Table (List View)

- Filter pills: active → `border-[#3b82f6] bg-[rgba(96,165,250,0.10)] text-[#60a5fa]`; inactive → `border-[rgba(255,255,255,0.08)] text-[#52525b] hover:border-[rgba(255,255,255,0.15)]`
- Table header: `bg-[rgba(255,255,255,0.02)]`
- Table rows: `divide-y divide-[rgba(255,255,255,0.04)]`, hover `hover:bg-[rgba(255,255,255,0.02)]`
- Status badges: use `STATUS_COLORS` values defined above
- No other structural changes

### Application Detail Page

- Back button: `text-[#52525b] hover:text-[#a1a1aa]`
- Edit button: `text-[#52525b] hover:text-[#60a5fa] border border-[rgba(255,255,255,0.08)] hover:border-[rgba(96,165,250,0.30)]`
- Stage timeline panel: `bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.06)]`
- Stage transition active button: `bg-[#3b82f6] hover:bg-[#2563eb]`
- History timeline dot: `bg-[#3b82f6]` (sky-500 solid fill)
- Rejection panel: `bg-[rgba(248,113,113,0.08)] border border-[rgba(248,113,113,0.25)]`, text `text-[#f87171]`

### Modals & Forms

**Glass rule:** Forms and modals stay **flat dark** (no `backdrop-filter`). Only colour tokens change.

- Modal panel: `bg-[#0e0e14] border border-[rgba(255,255,255,0.08)]`
- Input fields: `bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.10)] text-[#f4f4f5] focus:ring-[#60a5fa]`
- Primary button: `bg-[#3b82f6] hover:bg-[#2563eb] text-white`
- Cancel / secondary button: `text-[#71717a] hover:bg-[rgba(255,255,255,0.04)]`
- Delete / danger button: `bg-[#ef4444] hover:bg-[#dc2626] text-white` (unchanged)

### WysiwygEditor

- Outer border: `border border-[rgba(255,255,255,0.08)]`
- Toolbar background: `bg-[rgba(255,255,255,0.02)] border-b border-[rgba(255,255,255,0.06)]`
- Toolbar divider: `bg-[rgba(255,255,255,0.08)]`
- Active toolbar button: `bg-[rgba(96,165,250,0.15)] text-[#60a5fa]`
- Inactive toolbar button: `text-[#52525b] hover:bg-[rgba(255,255,255,0.04)] hover:text-[#a1a1aa]`
- Editor area: `bg-[rgba(255,255,255,0.02)]`, keep `prose-invert`

---

## Scope

All files touched:

| File | Change |
|---|---|
| `frontend/src/styles/globals.css` | Gradient background on body, remove both `--primary` and `--accent` CSS vars |
| `frontend/src/components/layout/Sidebar.tsx` | Narrower, English labels, Sky Blue active, glass panel |
| `frontend/src/components/layout/AppShell.tsx` | Transparent background (gradient comes from body) |
| `frontend/src/types/index.ts` | `STATUS_COLORS` updated to new glass tint values (see above) |
| `frontend/src/components/dashboard/StatsCards.tsx` | 4-col grid layout, tinted stat cards |
| `frontend/src/components/dashboard/UpcomingInterviews.tsx` | Sky Blue dates, panel style |
| `frontend/src/components/dashboard/RecentActivity.tsx` | Glow dots derived from action string, panel style |
| `frontend/src/pages/DashboardPage.tsx` | Two-row layout, ambient glow blobs |
| `frontend/src/components/kanban/KanbanColumn.tsx` | Status-tinted column backgrounds, glow dot headers |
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
| `frontend/src/components/applications/StageBadge.tsx` | `STATUS_COLORS` glass tints + neutral fallback for unknown status |
| `frontend/src/components/notes/WysiwygEditor.tsx` | Toolbar, active button colours |
| `frontend/src/pages/ApplicationDetailPage.tsx` | Back/edit buttons, ambient blob |

---

## Out of Scope

- No new features or behaviour changes
- No new pages or routes
- No font changes
- No `backdrop-filter` / blur on forms or modals (performance + readability)
- No CSS variable refactor — continue using Tailwind arbitrary values directly
