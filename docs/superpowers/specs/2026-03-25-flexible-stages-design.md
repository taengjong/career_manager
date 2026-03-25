# 유동적 전형 단계 관리 — 설계 문서

**Date**: 2026-03-25
**Status**: Approved

---

## Overview

기존 고정 단계(`서류준비 | 지원완료 | 서류합격 | 면접 | 최종합격 | 탈락`) 시스템을 유동적 단계 관리로 교체한다. 회사마다 전형 과정이 다르므로(코딩테스트, 과제 전형, 복수 면접 등) 지원별로 단계를 자유롭게 추가/수정할 수 있게 한다.

---

## Goals

- 지원별로 독립적인 전형 단계를 정의하고 진행 중에 유연하게 수정
- 최종 결과(합격/탈락)를 진행 단계와 분리하여 관리
- 탈락 시 어느 단계에서 탈락했는지 + 사유를 기록
- 칸반 보드와 테이블 뷰 모두에서 단계 정보를 자연스럽게 표현

---

## Database Schema Changes

### 신규: `application_stages`

| 컬럼 | 타입 | 제약 |
|---|---|---|
| id | INTEGER | PK, autoincrement |
| application_id | INTEGER | FK → applications.id, ON DELETE CASCADE, NOT NULL |
| name | TEXT | NOT NULL |
| order | INTEGER | NOT NULL |
| created_at | DATETIME | NOT NULL |

- `(application_id, order)`: UNIQUE 제약 — 같은 지원 내 order 중복 불가
- 같은 이름의 단계를 같은 지원 내에 여러 개 허용 (예: "면접" 2개 가능). DB 레벨 name 유니크 제약 없음.
- 지원 생성 시 기본 4개 행 자동 생성: 서류(order=1), 1차 면접(order=2), 2차 면접(order=3), 입사 준비(order=4)

### 변경: `applications`

| 컬럼 | 변경 내용 |
|---|---|
| `current_stage` TEXT (enum) | 제거 |
| `current_stage_id` INTEGER | 추가. FK → application_stages.id, NULL 허용 |
| `status` TEXT | 추가. `진행중 \| 합격 \| 탈락`, DEFAULT `진행중`, NOT NULL |
| `rejection_reason` TEXT | 추가. 탈락 사유, NULL 허용 |

**삽입 순서 (순환 FK 회피):**
1. `applications` 행 INSERT (`current_stage_id=NULL`)
2. `application_stages` 기본 4개 INSERT
3. `applications.current_stage_id`를 서류(order=1) id로 UPDATE

**`current_stage_id=NULL` 의미:** 탈락 여부와 무관하게, 아직 단계가 배정되지 않은 상태. 실제로는 생성 직후 즉시 서류 단계로 설정되므로 정상 흐름에서는 발생하지 않는다. 프론트엔드는 NULL일 경우 단계 이름을 "—"으로 표시.

**`status='탈락'` 처리:** `current_stage_id`를 NULL로 변경하지 않는다. 탈락 시점의 단계를 유지하여 "어느 단계에서 탈락했는지" 칸반과 테이블에서 표시 가능.

### 변경: `stage_histories`

| 컬럼 | 변경 내용 |
|---|---|
| `stage` TEXT | 제거 |
| `stage_id` INTEGER | 추가. FK → application_stages.id, ON DELETE CASCADE |

- `ON DELETE CASCADE`: application 삭제 시 application_stages가 cascade 삭제되고, stage_histories도 함께 cascade 삭제. `ON DELETE RESTRICT`를 사용하면 application 삭제 시 FK 충돌이 발생하므로 CASCADE로 통일.
- 단계 삭제 API(`DELETE /stages/{stage_id}`)에서 stage_histories 참조 여부를 앱 레벨에서 체크하여 400 반환. DB RESTRICT 대신 앱 레벨에서 보호.
- `stage_id`는 마이그레이션 완료 후 NOT NULL로 앱 레벨에서 강제 (SQLite의 ADD COLUMN NOT NULL 제한으로 인해 DB 레벨 NOT NULL은 마이그레이션 후 적용)

**SQLite DDL 전략:**
```sql
ALTER TABLE stage_histories ADD COLUMN stage_id INTEGER REFERENCES application_stages(id) ON DELETE CASCADE;
-- (NULL 허용으로 추가 후 데이터 백필)
UPDATE stage_histories SET stage_id = ... ;
-- 이후 앱 레벨에서 stage_id NULL 체크 강제 (SQLite는 ADD NOT NULL COLUMN 미지원)
```

**SQLite FK 설정:** `database.py`의 `@event.listens_for(engine, "connect")` 핸들러에서 `PRAGMA foreign_keys = ON`을 설정한다 (기존 코드에 이미 있을 수 있음). `applications.current_stage_id`의 순환 FK는 INSERT 시 NULL로 시작하고 UPDATE로 마무리하는 방식으로 FK 위반 없이 처리된다.

**application 삭제 시 cascade 안전성:** `stage_histories`는 `application_id → applications.id CASCADE`와 `stage_id → application_stages.id CASCADE` 두 FK를 가진다. SQLite는 부모 행 삭제 시 자식 행을 먼저 삭제하는 방식으로 CASCADE를 처리하므로, `applications` 삭제 → `stage_histories` 삭제(application_id cascade) → `application_stages` 삭제(application_id cascade) 순서로 안전하게 처리된다.

---

## API Changes

### 신규: 단계 관리 엔드포인트

| Method | Path | 설명 |
|---|---|---|
| GET | `/applications/{id}/stages` | 단계 목록 (order ASC) |
| POST | `/applications/{id}/stages` | 단계 추가 |
| PUT | `/applications/{id}/stages` | 단계 전체 순서 일괄 저장 |
| PUT | `/applications/{id}/stages/{stage_id}` | 단계 이름 수정 |
| DELETE | `/applications/{id}/stages/{stage_id}` | 단계 삭제 |

**`POST /applications/{id}/stages`** 요청:
```json
{ "name": "코딩테스트" }
```
- `order`는 자동 할당 (현재 최대 order + 1)
- `name` 필수, 빈 문자열 불가
- 응답: 전체 단계 목록 (order ASC)

**`PUT /applications/{id}/stages`** (순서 일괄 저장):
```json
{ "stage_ids": [3, 1, 4, 2] }
```
- `StageEditModal`에서 드래그 완료 후 "저장" 클릭 시 호출
- `stage_ids` 배열의 인덱스 순서대로 order를 1부터 재할당 (원자적 처리)
- 검증: `stage_ids`에 포함된 모든 id가 해당 `application_id`에 속해야 함. 하나라도 다른 application의 id이거나 존재하지 않으면 400 에러
- 검증: `stage_ids`는 해당 application의 기존 단계 id를 모두 포함해야 함. 누락된 id가 있으면 400 에러 ("모든 단계를 포함해야 합니다")
- 응답: 전체 단계 목록 (order ASC)

**`PUT /applications/{id}/stages/{stage_id}`** (이름 수정):
```json
{ "name": "코딩테스트" }
```
- 응답: 전체 단계 목록 (order ASC)

**에러 응답 형식:** 모든 400 에러는 FastAPI 기본 형식 `{ "detail": "<메시지>" }` 사용.

**`DELETE /applications/{id}/stages/{stage_id}`** 제약:
- `current_stage_id`가 해당 stage_id → 400 "현재 진행 중인 단계는 삭제할 수 없습니다"
- `stage_histories`에 참조된 경우 → 400 "이력이 있는 단계는 삭제할 수 없습니다"
- 성공 시 응답: 전체 단계 목록 (order ASC). 삭제 후 나머지 단계의 `order` 값은 재번호 매김 없이 원래 값 유지 (프론트엔드는 `order ASC` 정렬로 표시, 숫자 연속성은 보장하지 않음)

### 변경: `PATCH /applications/{id}/stage`

기존 요청: `{ stage, entered_at, memo }`
변경 요청: `{ stage_id, entered_at, memo }`

- `stage_id`: integer, FK → application_stages.id (필수)
- `entered_at`, `memo`: 기존과 동일하게 유지
- 처리: `applications.current_stage_id` 업데이트 + `stage_histories` 행 INSERT

### 신규: `PATCH /applications/{id}/status`

요청:
```json
{ "status": "탈락", "rejection_reason": "1차 면접 후 연락 없음" }
```
- `status`: `Literal["합격", "탈락"]` (필수). `"진행중"` 입력 시 422 (Pydantic validation error). 별도 Pydantic 스키마 `StatusUpdate`로 정의하여 `ApplicationUpdate`와 공유하지 않음.
- 허용되는 전환: `진행중 → 합격`, `진행중 → 탈락`, `합격 → 탈락`, `탈락 → 합격`
- 불가 전환: `합격 → 진행중`, `탈락 → 진행중` → 400 에러. 잘못 처리한 경우 ApplicationForm 수정으로 대응 (아래 참조)
- `rejection_reason`: `status='탈락'`일 때 선택적 (NULL 허용). `status='합격'`일 때 무시.
- `status='탈락'` 시 `current_stage_id`는 변경하지 않음 (탈락 시점 단계 보존)
- 응답: 전체 `ApplicationDetail`

**실수로 탈락/합격 처리한 경우 복구:** ApplicationForm(수정 모달)에 `status` 드롭다운 추가. 여기서 직접 `진행중`으로 변경 가능. `PUT /applications/{id}` 엔드포인트는 상태 전환 제약 없이 `status`를 직접 덮어쓰는 관리용 경로로 동작한다 (`PATCH /status`의 상태 기계 제약이 적용되지 않음).

### 변경: `GET /applications` 및 `GET /applications/{id}`

응답에 추가:
- `current_stage_id`: integer | null
- `current_stage_name`: string | null (JOIN으로 조회, NULL이면 "—" 표시)
- `status`: `진행중 | 합격 | 탈락`
- `rejection_reason`: string | null

`GET /applications/{id}` 응답에만 추가:
- `stages`: `application_stages` 전체 목록 (order ASC) — `StageTimeline` 및 `StageEditModal`에서 사용

`GET /applications` 필터 변경:
- 기존 `stage` 쿼리 파라미터 → `status` 쿼리 파라미터 (`진행중 | 합격 | 탈락`)

### 변경: `PUT /applications/{id}`

기존 수정 가능 필드에 추가:
- `status`: `진행중 | 합격 | 탈락` (선택적)
- `rejection_reason`: string (선택적, status='탈락'일 때만 의미 있음)

**`updated_at` 갱신:** `PATCH /stage`, `PATCH /status`, `PUT /applications/{id}` 모두 처리 완료 시 `applications.updated_at`을 현재 시각으로 업데이트한다.

### 변경: `GET /dashboard`

- `by_stage` → `by_status`: `{ "진행중": N, "합격": N, "탈락": N }` 집계
- `upcoming_interviews`: `status='진행중'`이고 `current_stage.name LIKE '%면접%'`인 지원 중, 해당 단계의 `stage_histories.entered_at`이 오늘부터 향후 14일 이내인 항목. `interview_date`는 `stage_histories.entered_at`으로 응답. **제약 인정:** `entered_at`은 단계 진입일로, 단계 진입 후 14일이 지나면 upcoming_interviews에서 사라진다. 면접 예정일을 별도로 관리하는 기능은 Out of Scope이므로 이 제약을 인지하고 구현.
- `recent_activity` action 문자열: `"{stage_name} 단계로 이동"` (stage_name은 application_stages.name JOIN)

---

## Frontend Changes

### 단계 관리 모달 (신규: `StageEditModal`)

`ApplicationDetailPage`에 "단계 편집" 버튼 추가. 클릭 시 `StageEditModal` 오픈.

모달 내부:
- 단계 목록 `@dnd-kit/sortable`로 드래그 순서 변경 (로컬 상태만 변경)
- 각 행: 단계 이름 인라인 편집, 삭제 버튼
- 현재 단계(`current_stage_id` 일치) 및 이력 참조 단계: 삭제 버튼 비활성화
- "+ 단계 추가" 버튼 → 새 행 인라인 입력
- **저장 버튼 클릭 시** 변경사항 순서대로 전송:
  1. 삭제된 단계: `DELETE /stages/{stage_id}` 순차 호출 (삭제 불가 제약에 해당하면 에러 토스트 후 중단)
  2. 새로 추가된 단계: `POST /stages` 순차 호출 → 각 응답에서 id 확보
  3. 이름 변경된 단계: `PUT /stages/{stage_id}` 순차 호출
  4. 순서 변경된 경우: `PUT /stages` (bulk) 호출 — 1번 삭제 후 남은 + 2번에서 생성된 id 전체 포함
  - 중간 단계 실패 시 남은 API 호출 중단, "일부만 저장됐습니다. 다시 확인해주세요" 에러 토스트 표시 후 `GET /applications/{id}` 재조회로 서버 상태와 동기화. 부분 저장은 허용된 동작으로 처리 (완전한 트랜잭션 보장 Out of Scope)
- 저장 완료 후 `GET /applications/{id}` 재조회하여 stages 최신화

### StageTimeline 변경

기존: 고정 enum `STAGES` 배열을 버튼으로 렌더링
변경:
- 상세 API 응답의 `stages` 배열을 버튼으로 렌더링 (order ASC)
- 단계 전환 버튼 클릭 시 `PATCH /stage`에 `stage_id` 전송
- 이력 목록: `stage_histories`의 `stage_id`를 `stages` 배열에서 lookup하여 이름 표시. lookup 실패 시(삭제된 단계 등) "(삭제된 단계)"로 표시

### 칸반 보드 (`KanbanBoard`, `KanbanColumn`, `KanbanCard`)

- 컬럼: 기존 6개 → **3개 고정** (`진행중 / 합격 / 탈락`)
- 카드 렌더링: 회사명/포지션 + `current_stage_name` 뱃지
  - 탈락 컬럼 카드: `current_stage_name`이 있으면 "(단계명)에서 탈락" 표시
- **드래그 동작:**
  - 진행중 → 합격: 바로 `PATCH /status { status: "합격" }` 호출
  - 진행중 → 탈락: `RejectionModal` 팝업 → 사유 입력(선택) 후 확인 → `PATCH /status { status: "탈락", rejection_reason }` 호출. 취소 시 카드 원래 위치 복원.
  - 합격 ↔ 탈락: `PATCH /status` 호출 (허용된 전환)
  - 역방향 드래그 (합격/탈락 → 진행중): 드롭 무시, 카드 원래 위치 복원 + `react-hot-toast`로 "ApplicationForm에서 상태를 변경해주세요" 안내
  - 같은 컬럼 내 드래그: 무시 (단계 전환은 상세 페이지의 StageTimeline에서)
- 드롭 성공 시 Zustand store의 해당 항목 `status`, `rejection_reason` 업데이트

### 테이블 뷰 (`ApplicationTable`)

추가 컬럼:
- **현재 단계**: `current_stage_name` 뱃지 (null이면 "—")
- **최종 상태**: `status` 뱃지 (진행중=blue / 합격=green / 탈락=red)

필터 변경:
- 기존 `stage` 드롭다운 → `status` 드롭다운 (`전체 | 진행중 | 합격 | 탈락`)

### ApplicationForm 변경

수정 모달에 `status` 드롭다운 추가 (`진행중 | 합격 | 탈락`). 잘못된 상태 처리의 복구 경로로 사용.

### Zustand Store (`applicationStore`)

타입 변경: `ApplicationItem`에 `current_stage_id`, `current_stage_name`, `status`, `rejection_reason` 추가.

액션 추가/변경:
- `transitionStage(id, stageId, stageName, enteredAt, memo)`: `PATCH /stage` 호출 성공 후, 스토어 내 `current_stage_id`, `current_stage_name`을 인자로 받은 값으로 직접 업데이트. `stageName`은 호출 측에서 로컬 `stages` 배열에서 lookup하여 전달.
- `updateStatus(id, status, rejectionReason?)`: `PATCH /status` 호출 성공 후, 스토어 내 `status`, `rejection_reason` 업데이트

### StatsCards 컴포넌트

대시보드 `by_stage` → `by_status` 응답 변경에 따라 표시 항목 변경:
- 기존: 단계별 카운트 (서류준비 N, 면접 N 등)
- 변경: 상태별 카운트 (진행중 N, 합격 N, 탈락 N)

### UpcomingInterviews 컴포넌트

`interview_date` 필드 이름 동일, 데이터 소스는 `stage_histories.entered_at`으로 변경. 컴포넌트 코드 변경 불필요, 단 타입 정의의 `DashboardStats` 내 `upcoming_interviews` 항목이 변경 사항 없이 기존 구조 유지.

### StageBadge 컴포넌트

- 기존: 고정 enum 색상 맵
- 변경: `status` prop으로 색상 결정 (진행중=amber / 합격=green / 탈락=red), `label` prop으로 표시 텍스트 지정

---

## Data Migration

앱 시작 시 (`create_all` 이후) `_run_migration()` 함수로 자동 실행. 이미 마이그레이션 완료된 경우 재실행 방지를 위해 `stage_histories` 테이블에 `stage_id` 컬럼이 존재하는지 여부로 판단 (`PRAGMA table_info(stage_histories)` 활용). 컬럼이 이미 있으면 스킵.

**`applications` 마이그레이션 (순서 중요):**

`application_stages` 기본 4개 생성 → `current_stage_id` 설정 → `status` 설정 순서로 처리.

| 기존 `current_stage` | 신규 `status` | `current_stage_id` |
|---|---|---|
| 서류준비 | 진행중 | 생성된 "서류" 단계 id |
| 지원완료 | 진행중 | 생성된 "서류" 단계 id |
| 서류합격 | 진행중 | 생성된 "1차 면접" 단계 id |
| 면접 | 진행중 | 생성된 "1차 면접" 단계 id |
| 최종합격 | 합격 | 생성된 "입사 준비" 단계 id |
| 탈락 | 탈락 | 생성된 "서류" 단계 id (탈락 시 단계 보존 정책 일관성) |

**`stage_histories` 마이그레이션:**

각 지원의 `application_stages`가 생성된 후 처리. 기존 `stage` TEXT 값을 아래 규칙으로 `stage_id`에 매핑:

| 기존 `stage` TEXT | 매핑되는 `application_stages.name` |
|---|---|
| 서류준비, 지원완료, 서류합격 | 서류 |
| 면접 | 1차 면접 |
| 최종합격 | 입사 준비 |
| 탈락 | 서류 (해당 지원의 order=1 단계) |

매핑 불가한 이력 행은 삭제하고 마이그레이션 로그(stdout)에 기록.

---

## Out of Scope

- 단계 템플릿 저장/공유 (전역 단계 프리셋)
- 단계별 목표 날짜 설정
- 모바일 최적화
