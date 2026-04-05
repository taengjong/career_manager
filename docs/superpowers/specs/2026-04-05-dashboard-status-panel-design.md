# Dashboard Status Panel — Design Spec

## Goal

Extend the dashboard to show the full picture of ongoing applications: upcoming scheduled events (document deadlines and interviews) and applications awaiting results after a completed stage.

## Background

The current dashboard shows upcoming interviews (within 14 days) and recent activity. Users want to see two additional dimensions:

1. **Upcoming Events** — any future-dated milestones: document deadlines and scheduled interviews, in a unified view with days-until countdown.
2. **Awaiting Results** — applications where a stage has already been completed (entered_at is in the past) and the user is waiting for a response.

---

## Data Model

### New field: `Application.deadline_date`

```python
deadline_date: Mapped[date | None] = mapped_column(Date, nullable=True)
```

- Optional. If not set, the application will not appear in the Upcoming Events deadline list.
- Represents the document submission deadline for that application.
- Added to `ApplicationCreate` and `ApplicationUpdate` Pydantic schemas.

No other model changes are needed. Awaiting status is derived from existing `StageHistory.entered_at` data.

---

## Backend

### DB Migration

Add `deadline_date DATE NULL` column to the `applications` table via Alembic migration.

### Schema updates

Add `deadline_date: date | None = None` to `ApplicationCreate` and `ApplicationUpdate`.

### Dashboard API — `get_dashboard_stats()`

Replace `upcoming_interviews` with `upcoming_events`. Add `awaiting_results`.

#### `upcoming_events`

Collect two types of items for 진행중 applications:

**Deadline items** (`type: "deadline"`):
- Filter: `deadline_date` is not null AND `deadline_date >= today`
- Fields: `application_id`, `company_name`, `position`, `stage_name = "서류 마감"`, `date = deadline_date`, `days_until = (deadline_date - today).days`, `type = "deadline"`

**Interview items** (`type: "interview"`):
- Filter: current stage name contains `"면접"` AND latest `StageHistory.entered_at` for that stage `>= today`
- Fields: `application_id`, `company_name`, `position`, `stage_name = current stage name`, `date = entered_at`, `days_until = (entered_at - today).days`, `type = "interview"`

Sort combined list by `date` ascending. No date-range limit (show all future events).

#### `awaiting_results`

- Filter: status == `"진행중"` AND current stage's latest `StageHistory.entered_at < today`
- For each match, compute `days_elapsed = (today - entered_at).days`
- Fields: `application_id`, `company_name`, `position`, `stage_name` (current stage name), `entered_at`, `days_elapsed`
- Sort: `days_elapsed` descending (longest wait first)
- Limit: 5 items

#### Remove

`upcoming_interviews` key is removed from the response. Frontend uses `upcoming_events` instead.

---

## Frontend

### `types/index.ts`

Replace `upcoming_interviews` in `DashboardStats` with `upcoming_events`. Add `awaiting_results`.

```typescript
export interface DashboardStats {
  total: number;
  by_status: Record<ApplicationStatus, number>;
  upcoming_events: {
    type: "deadline" | "interview";
    application_id: number;
    company_name: string;
    position: string;
    stage_name: string;   // "서류 마감" for deadline, current stage name for interview
    date: string;
    days_until: number;
  }[];
  awaiting_results: {
    application_id: number;
    company_name: string;
    position: string;
    stage_name: string;
    entered_at: string;
    days_elapsed: number;
  }[];
  recent_activity: {
    application_id: number;
    company_name: string;
    action: string;
    timestamp: string;
  }[];
}
```

### New component: `UpcomingEvents.tsx`

Replaces `UpcomingInterviews.tsx`. Receives `upcoming_events` array.

- Each row: date in `text-[#60a5fa] font-semibold` | company + stage label | `D-n` badge
- `D-0` = today, shown as `오늘`
- Type label: `"deadline"` → `"서류 마감"`, `"interview"` → stage name (company's current stage)
- Empty state: `"예정된 일정이 없습니다"` in `text-[#52525b]`

### New component: `AwaitingResults.tsx`

Receives `awaiting_results` array.

- Each row: glow dot (sky-400) | company name + stage label | `+n일` elapsed badge
- Stage label derived from `stage_name`:
  - Contains `"면접"` → `"${stage_name} 완료 후 대기중"`
  - Contains `"과제"` → `"과제 제출 후 대기중"`
  - Otherwise → `"${stage_name} 후 대기중"`
- Glow dot: `style={{ background: "#60a5fa", boxShadow: "0 0 6px #60a5fa" }}`
- Empty state: `"결과를 기다리는 전형이 없습니다"` in `text-[#52525b]`

### Updated: `DashboardPage.tsx`

Three-row layout:

```
Row 1: <StatsCards />                                   (unchanged)
Row 2: grid-cols-2 — <UpcomingEvents /> | <AwaitingResults />
Row 3: <RecentActivity />  (full-width)
```

Remove `UpcomingInterviews` import. Add `UpcomingEvents` and `AwaitingResults`.

### Updated: `ApplicationForm.tsx`

Add optional date input for `deadline_date`:

- Label: `"서류 마감일"` with `(선택)` note
- Input type: `date`
- Positioned after `apply_date` field
- Submits as `null` if empty

### Updated: `RecentActivity.tsx`

No logic change. Only layout change: it now renders at full width inside Row 3 (handled in `DashboardPage`). The component itself needs no modification.

---

## Scope

| File | Change |
|---|---|
| `backend/app/models/application.py` | Add `deadline_date` field |
| `backend/app/schemas/application.py` | Add `deadline_date` to Create/Update schemas |
| `backend/alembic/` or migration script | Add `deadline_date` column to DB |
| `backend/app/crud/applications.py` | Replace `upcoming_interviews` with `upcoming_events`, add `awaiting_results` |
| `frontend/src/types/index.ts` | Update `DashboardStats` type |
| `frontend/src/components/dashboard/UpcomingInterviews.tsx` | Delete (replaced by UpcomingEvents) |
| `frontend/src/components/dashboard/UpcomingEvents.tsx` | New component (replaces UpcomingInterviews) |
| `frontend/src/components/dashboard/AwaitingResults.tsx` | New component |
| `frontend/src/pages/DashboardPage.tsx` | Three-row layout |
| `frontend/src/components/applications/ApplicationForm.tsx` | Add `deadline_date` field |

### Out of Scope

- No changes to Kanban, ApplicationTable, or ApplicationDetailPage
- No new routes or pages
- No changes to stage history logic
- `UpcomingInterviews.tsx` can be deleted (replaced by `UpcomingEvents.tsx`)
