from fastapi import APIRouter, Depends
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.entities import Conversation, Memory, Message, Task
from app.rag.service import clear_documents

router = APIRouter(prefix="/admin", tags=["admin"])


@router.delete("/clear-all")
def clear_all_data(db: Session = Depends(get_db)) -> dict[str, str]:
    clear_documents(db)
    db.execute(delete(Message))
    db.execute(delete(Conversation))
    db.execute(delete(Memory))
    db.execute(delete(Task))
    db.commit()
    return {"status": "cleared"}
