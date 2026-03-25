# Career Manager MVP — 진행 현황

**최종 업데이트**: 2026-03-25

---

## 구현 완료 현황

### ✅ Phase 1: Backend Foundation (100%)

| Task | 내용 | 상태 |
|------|------|------|
| Task 1 | 프로젝트 셋업 & 디렉토리 구조 | ✅ |
| Task 2 | 데이터베이스 & ORM 모델 | ✅ |
| Task 3 | Pydantic 스키마 | ✅ |
| Task 4 | CRUD 함수 | ✅ |
| Task 5 | Applications 라우터 + 테스트 | ✅ |
| Task 6 | Dashboard 라우터 + 테스트 | ✅ |

**백엔드 테스트: 12/12 passed** (`pytest tests/ -v`)

### ✅ Phase 2: Frontend Setup (100%)

| Task | 내용 | 상태 |
|------|------|------|
| Task 7 | Vite + React + TypeScript + Tailwind 셋업 | ✅ |
| Task 8 | TypeScript 타입 + API 클라이언트 + Zustand Store | ✅ |
| Task 9 | AppShell + 라우팅 | ✅ |

### 🔄 Phase 3: Core UI (부분 완료)

| Task | 내용 | 상태 |
|------|------|------|
| Task 10 | StageBadge + ApplicationForm 모달 | ✅ |
| Task 11 | 칸반 보드 (DnD) | ✅ |
| Task 12 | 테이블 뷰 + ApplicationsPage 통합 | ⏳ 미완료 |

### ⏳ Phase 4: Detail Page + Dashboard (미완료)

| Task | 내용 | 상태 |
|------|------|------|
| Task 13 | ApplicationDetailPage (StageTimeline + MarkdownEditor) | ⏳ |
| Task 14 | DashboardPage | ⏳ |

---

## 구현된 내용 상세

### Backend (`backend/`)

**스택**: FastAPI + SQLite (SQLAlchemy 2.x ORM) + Pydantic 2.x

**데이터베이스 스키마**

- `applications`: 회사명, 포지션, 지원일, 현재 단계, 공고 URL, 마크다운 노트
- `stage_histories`: 단계 전환 이력 (단계, 날짜, 메모) — CASCADE DELETE

**API 엔드포인트** (`/api/v1`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/applications` | 목록 (stage/search 필터) |
| POST | `/applications` | 생성 |
| GET | `/applications/{id}` | 상세 + stage_histories |
| PUT | `/applications/{id}` | 수정 |
| DELETE | `/applications/{id}` | 삭제 |
| PATCH | `/applications/{id}/stage` | 단계 전환 |
| PUT | `/applications/{id}/notes` | 마크다운 노트 저장 |
| GET | `/dashboard` | 통계 (total, by_stage, upcoming_interviews, recent_activity) |

**테스트**: `backend/tests/` — 12개 통과 (CRUD, 단계 전환, 노트, 필터, 대시보드)

---

### Frontend (`frontend/`)

**스택**: React 18 + TypeScript + Vite + Tailwind CSS v3

**구현된 구조**

```
frontend/src/
├── types/index.ts           ✅ Stage 타입, STAGES, STAGE_COLORS, 인터페이스
├── api/
│   ├── client.ts            ✅ axios 인스턴스 (baseURL: /api/v1)
│   └── applications.ts      ✅ 8개 API 호출 함수
├── store/
│   └── applicationStore.ts  ✅ Zustand 전역 상태 (낙관적 업데이트 포함)
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx     ✅ 레이아웃 (사이드바 + Outlet + Toaster)
│   │   └── Sidebar.tsx      ✅ NavLink 네비게이션
│   ├── applications/
│   │   ├── StageBadge.tsx   ✅ 단계 색상 배지
│   │   └── ApplicationForm.tsx ✅ 생성/수정 모달 (@headlessui/react v2)
│   └── kanban/
│       ├── KanbanBoard.tsx  ✅ DnD 컨텍스트 + 드래그 핸들러
│       ├── KanbanColumn.tsx ✅ Droppable 컬럼
│       └── KanbanCard.tsx   ✅ Draggable 카드
└── pages/
    ├── DashboardPage.tsx    ⏳ 스텁 (Task 14에서 완성)
    ├── ApplicationsPage.tsx ⏳ 스텁 (Task 12에서 완성)
    └── ApplicationDetailPage.tsx ⏳ 스텁 (Task 13에서 완성)
```

**라우팅**

- `/` → DashboardPage
- `/applications` → ApplicationsPage (칸반/테이블 탭)
- `/applications/:id` → ApplicationDetailPage

---

## 아직 남은 작업

### Task 12: 테이블 뷰 + ApplicationsPage 통합
- `ApplicationTable.tsx` 생성 (회사명, 포지션, 단계, 지원일, 수정/삭제 액션)
- `ApplicationsPage.tsx` 완성: 칸반/테이블 탭 전환, "새 지원 추가" 버튼, `ApplicationForm` 연동

### Task 13: ApplicationDetailPage
- `StageTimeline.tsx`: 단계 이력 표시 + 단계 전환 폼
- `MarkdownEditor.tsx`: `@uiw/react-md-editor` 기반, 수동 저장 버튼
- `ApplicationDetailPage.tsx` 완성: 상세 정보 + 타임라인 + 에디터

### Task 14: DashboardPage
- `StatsCards.tsx`: 전체 지원 수 + 단계별 카드
- `UpcomingInterviews.tsx`: 14일 이내 면접 목록
- `RecentActivity.tsx`: 최근 활동 5건
- `DashboardPage.tsx` 완성: 통계 레이아웃

---

## 실행 방법

### Backend

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload
# → http://localhost:8000/docs (Swagger UI)
```

### Frontend

```bash
cd frontend
npm run dev
# → http://localhost:5173
```

> Vite가 `/api` 요청을 `localhost:8000`으로 프록시하므로 CORS 설정 불필요.

---

## 기술 스택 요약

| 구분 | 기술 |
|------|------|
| Backend | FastAPI 0.111+, SQLAlchemy 2.x, Pydantic 2.x, SQLite |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v3 |
| 상태 관리 | Zustand |
| DnD | @dnd-kit/core + @dnd-kit/sortable |
| 마크다운 | @uiw/react-md-editor |
| UI 컴포넌트 | @headlessui/react v2 |
| HTTP | axios |
| 라우팅 | react-router-dom v7 |
| 알림 | react-hot-toast |
| 날짜 | date-fns |
