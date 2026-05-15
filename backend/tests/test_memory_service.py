from app.services.memory_service import extract_memory_request, looks_sensitive


def test_extract_memory_request() -> None:
    assert extract_memory_request("Please remember I prefer concise summaries.") == (
        "I prefer concise summaries"
    )


def test_sensitive_memory_detection() -> None:
    assert looks_sensitive("my API key is abc123")
    assert not looks_sensitive("I like weekly planning on Mondays")
