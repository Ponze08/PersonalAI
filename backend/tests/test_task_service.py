from app.services.task_service import extract_task_request


def test_extract_task_request_with_priority() -> None:
    task = extract_task_request("Create task to renew passport tomorrow high priority")

    assert task is not None
    assert task.title == "renew passport"
    assert task.priority == "high"
    assert task.due_date is not None


def test_ignores_non_task_message() -> None:
    assert extract_task_request("What should I work on next?") is None
