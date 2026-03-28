def test_models_import():
    from app.models.application_stage import ApplicationStage
    from app.models.application import Application, APPLICATION_STATUSES, DEFAULT_STAGES
    from app.models.stage_history import StageHistory
    assert APPLICATION_STATUSES == ["진행중", "합격", "탈락"]
    assert DEFAULT_STAGES == ["서류", "1차 면접", "2차 면접", "입사 준비", "합격", "탈락"]


from app.crud.migration import run_migration

def test_migration_no_op_on_new_schema(db):
    """run_migration() is a no-op when stage_id column already exists (new schema)."""
    from app.models.application_stage import ApplicationStage
    from app.models.application import Application
    import datetime

    app_obj = Application(
        company_name="카카오",
        position="백엔드",
        apply_date=datetime.date(2026, 1, 1),
        status="진행중",
    )
    db.add(app_obj)
    db.commit()

    count_before = db.query(ApplicationStage).count()

    # On a freshly-created DB (new schema), migration should detect stage_id column
    # and return immediately without adding any stages
    run_migration(db)

    assert db.query(ApplicationStage).count() == count_before


def test_migration_called_twice_is_safe(db):
    """run_migration() can be called any number of times without error."""
    run_migration(db)
    run_migration(db)  # must not raise


def test_schemas_import():
    from app.schemas.application_stage import ApplicationStageOut, StageCreate, StageRename, StageReorder
    from app.schemas.application import ApplicationOut, ApplicationDetail, StatusUpdate
    from app.schemas.stage_history import StageHistoryOut, StageTransition
    s = StageCreate(name="코딩테스트")
    assert s.name == "코딩테스트"
    su = StatusUpdate(status="탈락", rejection_reason="서류 탈락")
    assert su.status == "탈락"


import pytest
from app.crud import stages as stage_crud
from app.models.application import Application
from app.models.application_stage import ApplicationStage


def _make_app(db):
    from datetime import date
    app = Application(
        company_name="테스트", position="백엔드",
        apply_date=date(2026, 1, 1), status="진행중"
    )
    db.add(app)
    db.flush()
    stages = stage_crud.create_default_stages(db, app.id)
    app.current_stage_id = stages[0].id
    db.commit()
    db.refresh(app)
    return app


def test_list_stages(db):
    app = _make_app(db)
    result = stage_crud.list_stages(db, app.id)
    assert len(result) == 6
    assert result[0].name == "서류"
    assert result[0].order == 1


def test_add_stage(db):
    app = _make_app(db)
    result = stage_crud.add_stage(db, app.id, "코딩테스트")
    assert len(result) == 7
    new = next(s for s in result if s.name == "코딩테스트")
    assert new.order == 7


def test_rename_stage(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    result = stage_crud.rename_stage(db, stages[1].id, "기술 면접")
    assert any(s.name == "기술 면접" for s in result)


def test_reorder_stages(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    reversed_ids = [s.id for s in reversed(stages)]
    result = stage_crud.reorder_stages(db, app.id, reversed_ids)
    assert result[0].id == stages[-1].id
    assert result[0].order == 1


def test_delete_stage_not_current(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    last = stages[-1]
    result = stage_crud.delete_stage(db, app.id, last.id)
    assert len(result) == 5


def test_delete_current_stage_raises(db):
    app = _make_app(db)
    with pytest.raises(ValueError, match="현재 진행 중인 단계"):
        stage_crud.delete_stage(db, app.id, app.current_stage_id)


def test_reorder_with_missing_ids_raises(db):
    app = _make_app(db)
    stages = stage_crud.list_stages(db, app.id)
    partial_ids = [s.id for s in stages[:2]]  # missing 2
    with pytest.raises(ValueError, match="모든 단계"):
        stage_crud.reorder_stages(db, app.id, partial_ids)


from app.crud.applications import create_application, transition_stage, update_status, get_dashboard_stats
from app.schemas.application import ApplicationCreate
from app.schemas.stage_history import StageTransition
from app.schemas.application import StatusUpdate


def test_create_application_generates_default_stages(db):
    data = ApplicationCreate(company_name="라인", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    assert len(app.stages) == 6
    assert app.stages[0].name == "서류"
    assert app.stages[4].name == "합격"
    assert app.stages[5].name == "탈락"
    assert app.current_stage_id == app.stages[0].id
    assert app.status == "진행중"


def test_transition_stage_uses_stage_id(db):
    data = ApplicationCreate(company_name="네이버", position="프론트", apply_date="2026-03-01")
    app = create_application(db, data)
    second_stage = app.stages[1]
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=second_stage.id, entered_at="2026-03-10"
    ))
    assert updated.current_stage_id == second_stage.id


def test_update_status_to_탈락(db):
    data = ApplicationCreate(company_name="당근", position="iOS", apply_date="2026-03-01")
    app = create_application(db, data)
    updated = update_status(db, app.id, StatusUpdate(status="탈락", rejection_reason="서류 탈락"))
    assert updated.status == "탈락"
    assert updated.rejection_reason == "서류 탈락"
    assert updated.current_stage_id is not None  # stage preserved on rejection


def test_update_status_합격_to_탈락_is_allowed(db):
    """합격→탈락 is a permitted transition."""
    data = ApplicationCreate(company_name="배민", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    update_status(db, app.id, StatusUpdate(status="합격"))
    # 합격→탈락 must NOT raise
    result = update_status(db, app.id, StatusUpdate(status="탈락", rejection_reason="처우 협의 결렬"))
    assert result.status == "탈락"


def test_transition_to_합격_stage_sets_status(db):
    data = ApplicationCreate(company_name="카카오", position="백엔드", apply_date="2026-03-01")
    app = create_application(db, data)
    합격_stage = next(s for s in app.stages if s.name == "합격")
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=합격_stage.id, entered_at="2026-03-15"
    ))
    assert updated.status == "합격"
    assert updated.rejection_reason is None
    assert updated.current_stage_id == 합격_stage.id


def test_transition_to_탈락_stage_sets_status_and_reason(db):
    data = ApplicationCreate(company_name="네이버", position="프론트", apply_date="2026-03-01")
    app = create_application(db, data)
    탈락_stage = next(s for s in app.stages if s.name == "탈락")
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=탈락_stage.id, entered_at="2026-03-15",
        rejection_reason="서류 탈락"
    ))
    assert updated.status == "탈락"
    assert updated.rejection_reason == "서류 탈락"


def test_transition_to_non_terminal_resets_status(db):
    """Transitioning from 합격/탈락 back to a normal stage resets status to 진행중."""
    data = ApplicationCreate(company_name="토스", position="iOS", apply_date="2026-03-01")
    app = create_application(db, data)
    합격_stage = next(s for s in app.stages if s.name == "합격")
    서류_stage = app.stages[0]
    # First go to 합격
    transition_stage(db, app.id, StageTransition(stage_id=합격_stage.id, entered_at="2026-03-15"))
    # Then revert to 서류
    updated = transition_stage(db, app.id, StageTransition(stage_id=서류_stage.id, entered_at="2026-03-20"))
    assert updated.status == "진행중"
    assert updated.rejection_reason is None


def test_transition_to_non_terminal_stage_no_status_change(db):
    """Transitioning between normal stages when status is 진행중 does NOT change status."""
    data = ApplicationCreate(company_name="쿠팡", position="BE", apply_date="2026-03-01")
    app = create_application(db, data)
    assert app.status == "진행중"
    second_stage = app.stages[1]  # 1차 면접
    updated = transition_stage(db, app.id, StageTransition(
        stage_id=second_stage.id, entered_at="2026-03-10"
    ))
    assert updated.status == "진행중"  # unchanged


def test_update_status_accepts_진행중(db):
    data = ApplicationCreate(company_name="당근", position="iOS", apply_date="2026-03-01")
    app = create_application(db, data)
    # Move to 탈락
    update_status(db, app.id, StatusUpdate(status="탈락", rejection_reason="서류 탈락"))
    # Revert to 진행중
    updated = update_status(db, app.id, StatusUpdate(status="진행중"))
    assert updated.status == "진행중"
    assert updated.rejection_reason is None


def test_update_status_진행중_via_api(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "라인", "position": "백엔드", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    # Move to 탈락
    client.patch(f"/api/v1/applications/{app_id}/status", json={"status": "탈락", "rejection_reason": "서류 탈락"})
    # Revert to 진행중
    r2 = client.patch(f"/api/v1/applications/{app_id}/status", json={"status": "진행중"})
    assert r2.status_code == 200
    assert r2.json()["status"] == "진행중"
    assert r2.json()["rejection_reason"] is None


def test_dashboard_by_status(db):
    data1 = ApplicationCreate(company_name="A", position="BE", apply_date="2026-03-01")
    data2 = ApplicationCreate(company_name="B", position="FE", apply_date="2026-03-01")
    app1 = create_application(db, data1)
    create_application(db, data2)
    update_status(db, app1.id, StatusUpdate(status="합격"))
    stats = get_dashboard_stats(db)
    assert "by_status" in stats
    assert stats["by_status"]["합격"] == 1
    assert stats["by_status"]["진행중"] == 1


def test_get_application_detail_includes_stages(client):
    # Create via API
    r = client.post("/api/v1/applications", json={
        "company_name": "카카오", "position": "백엔드", "apply_date": "2026-03-01"
    })
    assert r.status_code == 200
    app_id = r.json()["id"]

    r2 = client.get(f"/api/v1/applications/{app_id}")
    body = r2.json()
    assert "stages" in body
    assert len(body["stages"]) == 6
    assert body["stages"][0]["name"] == "서류"
    assert body["status"] == "진행중"
    assert body["current_stage_name"] == "서류"


def test_add_stage_endpoint(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "네이버", "position": "FE", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    r2 = client.post(f"/api/v1/applications/{app_id}/stages", json={"name": "코딩테스트"})
    assert r2.status_code == 200
    names = [s["name"] for s in r2.json()]
    assert "코딩테스트" in names


def test_patch_status_endpoint(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "토스", "position": "BE", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    r2 = client.patch(f"/api/v1/applications/{app_id}/status", json={
        "status": "탈락", "rejection_reason": "서류 탈락"
    })
    assert r2.status_code == 200
    assert r2.json()["status"] == "탈락"
    assert r2.json()["rejection_reason"] == "서류 탈락"


def test_patch_stage_uses_stage_id(client):
    r = client.post("/api/v1/applications", json={
        "company_name": "배민", "position": "iOS", "apply_date": "2026-03-01"
    })
    body = r.json()
    app_id = body["id"]
    stages = client.get(f"/api/v1/applications/{app_id}").json()["stages"]
    second_stage_id = stages[1]["id"]
    r2 = client.patch(f"/api/v1/applications/{app_id}/stage", json={
        "stage_id": second_stage_id, "entered_at": "2026-03-10"
    })
    assert r2.status_code == 200
    assert r2.json()["current_stage_id"] == second_stage_id


def test_patch_status_진행중_returns_200(client):
    """PATCH /status accepts '진행중' with 200 (now valid in Literal)."""
    r = client.post("/api/v1/applications", json={
        "company_name": "쿠팡", "position": "BE", "apply_date": "2026-03-01"
    })
    app_id = r.json()["id"]
    r2 = client.patch(f"/api/v1/applications/{app_id}/status", json={"status": "진행중"})
    assert r2.status_code == 200  # Pydantic accepts Literal["진행중","합격","탈락"]


# ── Stage notes endpoint ──────────────────────────────────────────────────────

def test_stage_notes_set(client):
    app_resp = client.post("/api/v1/applications", json={
        "company_name": "노트테스트", "position": "개발자", "apply_date": "2026-01-01"
    }).json()
    stage_id = app_resp["stages"][0]["id"]
    app_id = app_resp["id"]

    resp = client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                        json={"notes": "<p>자기소개서 내용</p>"})
    assert resp.status_code == 200
    assert resp.json()["notes"] == "<p>자기소개서 내용</p>"


def test_stage_notes_overwrite(client):
    app_resp = client.post("/api/v1/applications", json={
        "company_name": "노트테스트2", "position": "QA", "apply_date": "2026-01-01"
    }).json()
    stage_id = app_resp["stages"][0]["id"]
    app_id = app_resp["id"]

    client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                 json={"notes": "<p>초안</p>"})
    resp = client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                        json={"notes": "<p>최종본</p>"})
    assert resp.status_code == 200
    assert resp.json()["notes"] == "<p>최종본</p>"


def test_stage_notes_404_wrong_app(client):
    app1 = client.post("/api/v1/applications", json={
        "company_name": "앱1", "position": "개발", "apply_date": "2026-01-01"
    }).json()
    app2 = client.post("/api/v1/applications", json={
        "company_name": "앱2", "position": "개발", "apply_date": "2026-01-01"
    }).json()
    app2_stage_id = app2["stages"][0]["id"]

    resp = client.patch(f"/api/v1/applications/{app1['id']}/stages/{app2_stage_id}/notes",
                        json={"notes": "some notes"})
    assert resp.status_code == 404


def test_stage_notes_clear(client):
    app_resp = client.post("/api/v1/applications", json={
        "company_name": "클리어테스트", "position": "개발자", "apply_date": "2026-01-01"
    }).json()
    stage_id = app_resp["stages"][0]["id"]
    app_id = app_resp["id"]

    client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                 json={"notes": "<p>some notes</p>"})
    resp = client.patch(f"/api/v1/applications/{app_id}/stages/{stage_id}/notes",
                        json={"notes": ""})
    assert resp.status_code == 200
    assert resp.json()["notes"] == ""


def test_migration_notes_idempotent(db):
    from app.crud.migration import _run_notes_migration
    _run_notes_migration(db)
    _run_notes_migration(db)  # must not raise


def test_application_detail_has_notes_field(client):
    resp = client.post("/api/v1/applications", json={
        "company_name": "필드테스트", "position": "개발자", "apply_date": "2026-01-01"
    })
    app_id = resp.json()["id"]
    detail = client.get(f"/api/v1/applications/{app_id}").json()
    assert "notes" in detail
    assert "notes_markdown" not in detail


def test_application_stage_in_detail_has_notes(client):
    resp = client.post("/api/v1/applications", json={
        "company_name": "스테이지노트", "position": "개발자", "apply_date": "2026-01-01"
    })
    app_id = resp.json()["id"]
    detail = client.get(f"/api/v1/applications/{app_id}").json()
    for stage in detail["stages"]:
        assert "notes" in stage
