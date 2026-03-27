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
