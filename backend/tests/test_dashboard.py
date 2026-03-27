from datetime import date


def test_dashboard_empty(client):
    res = client.get("/api/v1/dashboard")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 0
    assert "by_status" in data
    assert data["by_status"]["진행중"] == 0
    assert data["upcoming_interviews"] == []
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


def test_dashboard_upcoming_interviews(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "카카오", "position": "백엔드", "apply_date": str(date.today())
    }).json()
    app_id = created["id"]
    # Get stages for this application and find one with '면접' in the name
    stages = client.get(f"/api/v1/applications/{app_id}").json()["stages"]
    interview_stage = next(s for s in stages if "면접" in s["name"])
    from datetime import timedelta
    interview_date = (date.today() + timedelta(days=7)).isoformat()
    client.patch(f"/api/v1/applications/{app_id}/stage", json={
        "stage_id": interview_stage["id"],
        "entered_at": interview_date,
    })
    res = client.get("/api/v1/dashboard")
    data = res.json()
    assert len(data["upcoming_interviews"]) == 1
    assert data["upcoming_interviews"][0]["company_name"] == "카카오"
