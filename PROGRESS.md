# Career Manager MVP — 진행 현황

**최종 업데이트**: 2026-03-25

---

## 구현 완료 현황 — 전체 14개 태스크 완료 ✅

### Phase 1: Backend Foundation

| Task | 내용 | 상태 |
|------|------|------|
| Task 1 | 프로젝트 셋업 & 디렉토리 구조 | ✅ |
| Task 2 | 데이터베이스 & ORM 모델 | ✅ |
| Task 3 | Pydantic 스키마 | ✅ |
| Task 4 | CRUD 함수 | ✅ |
| Task 5 | Applications 라우터 + 테스트 | ✅ |
| Task 6 | Dashboard 라우터 + 테스트 | ✅ |

**백엔드 테스트: 12/12 passed** (`pytest tests/ -v`)

### Phase 2: Frontend Setup

| Task | 내용 | 상태 |
|------|------|------|
| Task 7 | Vite + React + TypeScript + Tailwind 셋업 | ✅ |
| Task 8 | TypeScript 타입 + API 클라이언트 + Zustand Store | ✅ |
| Task 9 | AppShell + 라우팅 | ✅ |

### Phase 3: Core UI

| Task | 내용 | 상태 |
|------|------|------|
| Task 10 | StageBadge + ApplicationForm 모달 | ✅ |
| Task 11 | 칸반 보드 (DnD) | ✅ |
| Task 12 | 테이블 뷰 + ApplicationsPage 통합 | ✅ |

### Phase 4: Detail Page + Dashboard

| Task | 내용 | 상태 |
|------|------|------|
| Task 13 | ApplicationDetailPage (StageTimeline + MarkdownEditor) | ✅ |
| Task 14 | DashboardPage | ✅ |

---

## 버그 수정 이력

| 날짜 | 내용 |
|------|------|
| 2026-03-25 | `ApplicationForm` — 모달 재오픈 시 이전 입력값 잔류 버그 수정 (useEffect로 초기화) |
| 2026-03-25 | `MarkdownEditor` — 단계 전환 후 미저장 노트가 사라지는 버그 수정 (isDirty 체크) |
| 2026-03-25 | `KanbanBoard` — 카드 클릭이 드래그로 오인되어 의도치 않은 단계 전환 발생 버그 수정 (MouseSensor 최소 이동 거리 8px 설정, over.id 유효성 검증 추가) |

---

## 알려진 이슈

| 이슈 | 설명 | 우선순위 |
|------|------|----------|
| `career.db` 권한 오류 | 서브에이전트가 root 권한으로 파일 생성하여 쓰기 불가. `sudo chown -R $(whoami) backend/` 로 해결 | 환경 설정 |

---

## 프로젝트 구조

```
career_manager/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI 앱, CORS, 라우터 등록
│   │   ├── database.py          # SQLAlchemy 엔진, 세션
│   │   ├── models/              # Application, StageHistory ORM
│   │   ├── schemas/             # Pydantic 스키마
│   │   ├── routers/             # applications, dashboard 엔드포인트
│   │   └── crud/                # DB 조작 함수
│   ├── tests/                   # pytest 테스트 (12개)
│   ├── requirements.txt
│   └── pytest.ini
└── frontend/
    └── src/
        ├── types/index.ts       # Stage 타입, 인터페이스
        ├── api/                 # axios 클라이언트, API 함수
        ├── store/               # Zustand 전역 상태
        ├── components/
        │   ├── layout/          # AppShell, Sidebar
        │   ├── applications/    # StageBadge, ApplicationForm, StageTimeline
        │   ├── kanban/          # KanbanBoard, KanbanColumn, KanbanCard
        │   ├── table/           # ApplicationTable
        │   ├── notes/           # MarkdownEditor
        │   └── dashboard/       # StatsCards, UpcomingInterviews, RecentActivity
        └── pages/               # DashboardPage, ApplicationsPage, ApplicationDetailPage
```

---

## API 엔드포인트 (`/api/v1`)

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

---

## 지원 단계

`서류준비` → `지원완료` → `서류합격` → `면접` → `최종합격` / `탈락`

---

## 기술 스택

| 구분 | 기술 |
|------|------|
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2.x, Pydantic 2.x, SQLite |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v3 |
| 상태 관리 | Zustand |
| DnD | @dnd-kit/core + @dnd-kit/sortable |
| 마크다운 | @uiw/react-md-editor |
| UI 컴포넌트 | @headlessui/react v2 |
| HTTP | axios |
| 라우팅 | react-router-dom v7 |
| 알림 | react-hot-toast |
| 날짜 | date-fns |
