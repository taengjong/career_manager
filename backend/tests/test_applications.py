from datetime import date


def test_create_application(client):
    res = client.post("/api/v1/applications", json={
        "company_name": "카카오",
        "position": "백엔드 엔지니어",
        "apply_date": str(date.today()),
    })
    assert res.status_code == 200
    data = res.json()
    assert data["company_name"] == "카카오"
    assert data["current_stage_name"] == "서류"
    assert data["status"] == "진행중"
    assert len(data["stage_histories"]) == 1


def test_get_applications(client):
    client.post("/api/v1/applications", json={
        "company_name": "네이버", "position": "SRE", "apply_date": str(date.today())
    })
    res = client.get("/api/v1/applications")
    assert res.status_code == 200
    assert len(res.json()) == 1


def test_get_application_detail(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "라인", "position": "iOS", "apply_date": str(date.today())
    }).json()
    res = client.get(f"/api/v1/applications/{created['id']}")
    assert res.status_code == 200
    assert res.json()["id"] == created["id"]


def test_update_application(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "토스", "position": "데이터", "apply_date": str(date.today())
    }).json()
    res = client.put(f"/api/v1/applications/{created['id']}", json={"position": "데이터 엔지니어"})
    assert res.status_code == 200
    assert res.json()["position"] == "데이터 엔지니어"


def test_delete_application(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "당근", "position": "PM", "apply_date": str(date.today())
    }).json()
    res = client.delete(f"/api/v1/applications/{created['id']}")
    assert res.status_code == 200
    assert client.get(f"/api/v1/applications/{created['id']}").status_code == 404


def test_stage_transition(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "쿠팡", "position": "백엔드", "apply_date": str(date.today())
    }).json()
    app_id = created["id"]
    stages = client.get(f"/api/v1/applications/{app_id}").json()["stages"]
    second_stage_id = stages[1]["id"]
    res = client.patch(f"/api/v1/applications/{app_id}/stage", json={
        "stage_id": second_stage_id,
        "entered_at": str(date.today()),
        "memo": "이력서 제출 완료",
    })
    assert res.status_code == 200
    data = res.json()
    assert data["current_stage_id"] == second_stage_id
    assert len(data["stage_histories"]) == 2


def test_update_notes(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "배민", "position": "안드로이드", "apply_date": str(date.today())
    }).json()
    res = client.put(f"/api/v1/applications/{created['id']}/notes", json={
        "notes_markdown": "## 기술 면접 준비\n- [ ] JVM"
    })
    assert res.status_code == 200
    assert "JVM" in res.json()["notes_markdown"]


def test_filter_by_status(client):
    # Create two applications, set one to 탈락
    r1 = client.post("/api/v1/applications", json={
        "company_name": "A사", "position": "백엔드", "apply_date": str(date.today())
    }).json()
    client.post("/api/v1/applications", json={
        "company_name": "B사", "position": "프론트", "apply_date": str(date.today())
    })
    client.patch(f"/api/v1/applications/{r1['id']}/status", json={"status": "탈락"})
    res = client.get("/api/v1/applications?status=탈락")
    assert len(res.json()) == 1
    assert res.json()[0]["company_name"] == "A사"


def test_search_applications(client):
    client.post("/api/v1/applications", json={
        "company_name": "카카오", "position": "백엔드", "apply_date": str(date.today())
    })
    client.post("/api/v1/applications", json={
        "company_name": "네이버", "position": "프론트엔드", "apply_date": str(date.today())
    })
    res = client.get("/api/v1/applications?search=카카오")
    assert len(res.json()) == 1
    assert res.json()[0]["company_name"] == "카카오"
