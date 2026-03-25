from datetime import date


def test_dashboard_empty(client):
    res = client.get("/api/v1/dashboard")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 0
    assert data["by_stage"]["서류준비"] == 0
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
    assert data["by_stage"]["서류준비"] == 3


def test_dashboard_upcoming_interviews(client):
    created = client.post("/api/v1/applications", json={
        "company_name": "카카오", "position": "백엔드", "apply_date": str(date.today())
    }).json()
    from datetime import timedelta
    interview_date = (date.today() + timedelta(days=7)).isoformat()
    client.patch(f"/api/v1/applications/{created['id']}/stage", json={
        "stage": "면접",
        "entered_at": interview_date,
    })
    res = client.get("/api/v1/dashboard")
    data = res.json()
    assert len(data["upcoming_interviews"]) == 1
    assert data["upcoming_interviews"][0]["company_name"] == "카카오"
