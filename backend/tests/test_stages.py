def test_models_import():
    from app.models.application_stage import ApplicationStage
    from app.models.application import Application, APPLICATION_STATUSES, DEFAULT_STAGES
    from app.models.stage_history import StageHistory
    assert APPLICATION_STATUSES == ["진행중", "합격", "탈락"]
    assert DEFAULT_STAGES == ["서류", "1차 면접", "2차 면접", "입사 준비"]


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
    assert len(result) == 4
    assert result[0].name == "서류"
    assert result[0].order == 1


def test_add_stage(db):
    app = _make_app(db)
    result = stage_crud.add_stage(db, app.id, "코딩테스트")
    assert len(result) == 5
    new = next(s for s in result if s.name == "코딩테스트")
    assert new.order == 5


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
    assert len(result) == 3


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
