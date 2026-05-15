from __future__ import annotations

from pathlib import Path

from fastapi import UploadFile
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.entities import Document, DocumentChunk
from app.providers.base import LLMProvider
from app.rag.chunking import chunk_text
from app.rag.loaders import extract_upload_text
from app.rag.vector_store import ChromaVectorStore
from app.schemas.conversation import Citation


async def ingest_document(db: Session, file: UploadFile, provider: LLMProvider) -> Document:
    text, raw = await extract_upload_text(file)
    if not text:
        raise ValueError("No extractable text found in document.")

    document = Document(filename=file.filename or "uploaded-document", content_type=file.content_type)
    db.add(document)
    db.flush()

    chunks = chunk_text(text)
    embeddings = await provider.embed(chunks)
    ids: list[str] = []
    metadatas: list[dict[str, str | int]] = []
    for index, chunk in enumerate(chunks):
        embedding_id = f"doc-{document.id}-chunk-{index}"
        db.add(
            DocumentChunk(
                document_id=document.id,
                chunk_index=index,
                content=chunk,
                embedding_id=embedding_id,
            )
        )
        ids.append(embedding_id)
        metadatas.append(
            {"document_id": document.id, "chunk_index": index, "filename": document.filename}
        )

    ChromaVectorStore().add(ids=ids, texts=chunks, embeddings=embeddings, metadatas=metadatas)
    _persist_upload(document.id, file.filename or "uploaded-document", raw)
    db.commit()
    db.refresh(document)
    return document


async def retrieve_context(
    db: Session,
    query: str,
    provider: LLMProvider,
    limit: int = 5,
) -> list[Citation]:
    query_embedding = (await provider.embed([query]))[0]
    results = ChromaVectorStore().query(query_embedding, limit=limit)
    citations: list[Citation] = []
    for item in results:
        metadata = item["metadata"]
        embedding_id = item["embedding_id"]
        chunk = db.scalar(select(DocumentChunk).where(DocumentChunk.embedding_id == embedding_id))
        if chunk is None:
            continue
        document = db.get(Document, chunk.document_id)
        if document is None:
            continue
        citations.append(
            Citation(
                document_id=document.id,
                chunk_id=chunk.id,
                filename=document.filename,
                snippet=_snippet(chunk.content),
            )
        )
    return citations


def delete_document(db: Session, document_id: int) -> bool:
    document = db.get(Document, document_id)
    if document is None:
        return False
    chunk_ids = [chunk.embedding_id for chunk in document.chunks]
    ChromaVectorStore().delete(chunk_ids)
    db.delete(document)
    db.commit()
    _delete_persisted_upload(document_id)
    return True


def list_documents_with_counts(db: Session) -> list[tuple[Document, int]]:
    stmt = (
        select(Document, func.count(DocumentChunk.id))
        .outerjoin(DocumentChunk)
        .group_by(Document.id)
        .order_by(Document.created_at.desc())
    )
    return list(db.execute(stmt).all())


def clear_documents(db: Session) -> None:
    ChromaVectorStore().clear()
    db.execute(delete(DocumentChunk))
    db.execute(delete(Document))
    db.commit()
    uploads = Path(settings.uploads_path)
    if uploads.exists():
        for item in uploads.iterdir():
            if item.is_file():
                item.unlink()


def _snippet(content: str, limit: int = 500) -> str:
    compact = " ".join(content.split())
    return compact[:limit] + ("..." if len(compact) > limit else "")


def _persist_upload(document_id: int, filename: str, raw: bytes) -> None:
    uploads = Path(settings.uploads_path)
    uploads.mkdir(parents=True, exist_ok=True)
    safe_name = Path(filename).name
    (uploads / f"{document_id}-{safe_name}").write_bytes(raw)


def _delete_persisted_upload(document_id: int) -> None:
    uploads = Path(settings.uploads_path)
    if uploads.exists():
        for item in uploads.glob(f"{document_id}-*"):
            if item.is_file():
                item.unlink()
