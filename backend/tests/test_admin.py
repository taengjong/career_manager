from datetime import date


def test_reset_empty_db(client):
    res = client.delete("/api/v1/admin/reset")
    assert res.status_code == 200
    assert res.json() == {"ok": True}


def test_reset_clears_data(client):
    # Insert an application (auto-creates application_stages + stage_history)
    client.post("/api/v1/applications", json={
        "company_name": "테스트", "position": "개발자", "apply_date": str(date.today())
    })
    assert client.get("/api/v1/applications").json() != []

    res = client.delete("/api/v1/admin/reset")
    assert res.status_code == 200
    assert res.json() == {"ok": True}
    assert client.get("/api/v1/applications").json() == []
