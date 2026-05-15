from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.providers.openai_provider import get_provider
from app.rag.service import delete_document, ingest_document, list_documents_with_counts
from app.schemas.document import DocumentRead

router = APIRouter(prefix="/documents", tags=["documents"])


@router.get("", response_model=list[DocumentRead])
def list_documents(db: Session = Depends(get_db)) -> list[DocumentRead]:
    return [
        DocumentRead(
            id=document.id,
            filename=document.filename,
            content_type=document.content_type,
            status=document.status,
            error=document.error,
            created_at=document.created_at,
            chunk_count=count,
        )
        for document, count in list_documents_with_counts(db)
    ]


@router.post("", response_model=DocumentRead)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> DocumentRead:
    try:
        document = await ingest_document(db, file, get_provider())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return DocumentRead(
        id=document.id,
        filename=document.filename,
        content_type=document.content_type,
        status=document.status,
        error=document.error,
        created_at=document.created_at,
        chunk_count=len(document.chunks),
    )


@router.delete("/{document_id}", status_code=204)
def remove_document(document_id: int, db: Session = Depends(get_db)) -> None:
    if not delete_document(db, document_id):
        raise HTTPException(status_code=404, detail="Document not found")
