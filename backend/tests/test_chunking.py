from app.rag.chunking import chunk_text


def test_chunk_text_keeps_short_text_as_single_chunk() -> None:
    assert chunk_text("one\n\ntwo", chunk_size=100) == ["one\ntwo"]


def test_chunk_text_overlaps_long_text() -> None:
    text = "a" * 120
    chunks = chunk_text(text, chunk_size=50, overlap=10)

    assert len(chunks) == 3
    assert chunks[1].startswith("a")
