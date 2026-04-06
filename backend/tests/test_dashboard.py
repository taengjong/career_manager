from datetime import date, timedelta


def test_dashboard_empty(client):
    res = client.get("/api/v1/dashboard")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 0
    assert "by_status" in data
    assert data["by_status"]["진행중"] == 0
    assert data["upcoming_events"] == []
    assert data["awaiting_results"] == []
    assert data["recent_activity"] == []


def test_dashboard_counts(client):
    for company in ["A", "B", "C"]:
        client.post("/api/v1/applications", json={
            "company_name": company, "position": "개발자", "apply_date": str(date.today())
        })
    res = client.get("/api/v1/dashboard")
    data = res.json()
    assert data["total"] == 3
    assert data["by_status"]["진행중"] == 3


def test_dashboard_upcoming_events(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "카카오", "position": "백엔드", "apply_date": str(date.today())
    }).json()
    app_id = created["id"]
    stages = client.get(f"/api/v1/applications/{app_id}").json()["stages"]
    interview_stage = next(s for s in stages if "면접" in s["name"])
    interview_date = (date.today() + timedelta(days=7)).isoformat()
    client.patch(f"/api/v1/applications/{app_id}/stage", json={
        "stage_id": interview_stage["id"],
        "entered_at": interview_date,
    })
    res = client.get("/api/v1/dashboard")
    data = res.json()
    assert len(data["upcoming_events"]) == 1
    assert data["upcoming_events"][0]["company_name"] == "카카오"
    assert data["upcoming_events"][0]["type"] == "interview"
    assert data["upcoming_events"][0]["days_until"] == 7


def test_dashboard_awaiting_results(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "네이버", "position": "백엔드", "apply_date": str(date.today())
    }).json()
    app_id = created["id"]
    stages = client.get(f"/api/v1/applications/{app_id}").json()["stages"]
    first_stage = stages[0]
    past_date = (date.today() - timedelta(days=3)).isoformat()
    client.patch(f"/api/v1/applications/{app_id}/stage", json={
        "stage_id": first_stage["id"],
        "entered_at": past_date,
    })
    res = client.get("/api/v1/dashboard")
    data = res.json()
    assert any(r["company_name"] == "네이버" for r in data["awaiting_results"])
    result = next(r for r in data["awaiting_results"] if r["company_name"] == "네이버")
    assert result["days_elapsed"] == 3
