# Reset All Data — Design Spec

## Goal

Add a "데이터 초기화" button that lets the user wipe all application data from the SQLite database in one click, without needing to delete the DB file manually.

## Background

During development and testing, users accumulate dummy data and want a fast way to clear it. Currently the only option is to manually delete `career.db` and restart the server. The new reset feature does this via the UI without any server restart.

---

## Backend

### New router: `backend/app/routers/admin.py`

Single endpoint:

```
DELETE /api/v1/admin/reset
```

- Deletes all rows from every table in dependency order to respect FK constraints:
  1. `stage_history`
  2. `application_stages`
  3. `applications`
- Uses `db.execute(text("DELETE FROM <table>"))` inside a single transaction; commits once all deletes succeed.
- Returns `{"ok": True}` on success.
- No request body or query parameters.

### Registration

`main.py` imports and registers `admin.router` alongside existing routers.

---

## Frontend

### `Sidebar.tsx`

- Sidebar gains a bottom section separated from the nav by a top border.
- Button label: `"데이터 초기화"`
- Styling: small text, red destructive tone (`text-[#f87171]`, `border-[rgba(248,113,113,0.3)]`), transparent background, hover darkens slightly.
- Clicking the button opens a confirmation modal (inline state, no separate component file needed).

### Confirmation modal

- Rendered inside `Sidebar.tsx` via a `showConfirm` boolean state.
- Overlay: fixed full-screen backdrop (`bg-black/60`).
- Card: centered, dark background matching app theme.
- Message: `"모든 지원 데이터가 삭제됩니다. 되돌릴 수 없습니다."`
- Two buttons: "취소" (closes modal) and "삭제" (calls API).
- "삭제" button is disabled while the request is in flight (`loading` state) to prevent double-submit.
- On success: `window.location.reload()` — simplest way to reset all in-memory React state.
- On error: alert with error message, modal stays open.

---

## Testing

### `backend/tests/test_admin.py`

Two tests:

1. `test_reset_empty_db` — call reset on an empty DB, assert 200 and `{"ok": True}`.
2. `test_reset_clears_data` — insert one application, call reset, assert `GET /api/v1/applications` returns an empty list.

---

## Scope

| File | Change |
|---|---|
| `backend/app/routers/admin.py` | New file — DELETE /api/v1/admin/reset endpoint |
| `backend/app/main.py` | Register admin router |
| `backend/tests/test_admin.py` | New file — 2 tests |
| `frontend/src/components/layout/Sidebar.tsx` | Add reset button + confirmation modal |

### Out of Scope

- No authentication or access control (personal-use tool)
- No soft-delete or undo
- No per-table selective deletion
- No changes to any other page or component
