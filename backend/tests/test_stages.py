def test_models_import():
    from app.models.application_stage import ApplicationStage
    from app.models.application import Application, APPLICATION_STATUSES, DEFAULT_STAGES
    from app.models.stage_history import StageHistory
    assert APPLICATION_STATUSES == ["진행중", "합격", "탈락"]
    assert DEFAULT_STAGES == ["서류", "1차 면접", "2차 면접", "입사 준비"]
