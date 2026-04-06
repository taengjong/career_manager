# Career Manager

개인 이직 준비를 위한 로컬 웹 앱. 지원 현황 트래킹, 면접 준비 노트, 대시보드를 한 곳에서 관리한다.

---

## 스크린샷

### 대시보드
![Dashboard](dashboard.png)

### 지원 현황
![Applications](application.png)

---

## 실행 방법

백엔드와 프론트엔드를 **각각 다른 터미널**에서 실행한다.

### 1. 백엔드 실행

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload
```

- 서버 주소: `http://localhost:8000`
- Swagger UI (API 문서): `http://localhost:8000/docs`

> 처음 실행 시 `career.db` SQLite 파일이 자동 생성된다.

### 2. 프론트엔드 실행

```bash
cd frontend
npm run dev
```

- 앱 주소: `http://localhost:5173`

> Vite가 `/api` 요청을 `localhost:8000`으로 프록시하므로 CORS 설정은 불필요하다.

---

## 최초 설치 (처음 클론 시)

### 백엔드 의존성 설치

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 프론트엔드 의존성 설치

```bash
cd frontend
npm install
```

---

## 백엔드 테스트 실행

```bash
cd backend
source .venv/bin/activate
pytest tests/ -v
```

---

## 주요 기능

| 페이지 | URL | 기능 |
|--------|-----|------|
| 대시보드 | `/` | 전체/단계별 통계, 임박 면접(14일 이내), 최근 활동 |
| 지원 현황 | `/applications` | 칸반 보드(드래그&드롭) + 테이블 탭 전환, 지원 추가/수정/삭제 |
| 상세 페이지 | `/applications/:id` | 단계 전환 이력, 마크다운 면접 노트 편집 |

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
| UI | @headlessui/react v2 |
| HTTP | axios |
| 라우팅 | react-router-dom v7 |
