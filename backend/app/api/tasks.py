from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.entities import Task
from app.schemas.task import TaskCreate, TaskRead, TaskUpdate

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskRead])
def list_tasks(status: str | None = None, db: Session = Depends(get_db)) -> list[Task]:
    stmt = select(Task).order_by(desc(Task.created_at))
    if status:
        stmt = stmt.where(Task.status == status)
    return list(db.scalars(stmt).all())


@router.post("", response_model=TaskRead)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)) -> Task:
    task = Task(
        title=payload.title.strip(),
        description=payload.description,
        due_date=payload.due_date,
        priority=payload.priority,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)) -> Task:
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    update = payload.model_dump(exclude_unset=True)
    if "title" in update and update["title"] is not None:
        task.title = update["title"].strip()
    if "description" in update:
        task.description = update["description"]
    if "due_date" in update:
        task.due_date = update["due_date"]
    if "priority" in update and update["priority"] is not None:
        task.priority = update["priority"]
    if "status" in update and update["status"] is not None:
        task.status = update["status"]
        task.completed_at = (
            datetime.now(timezone.utc).replace(tzinfo=None) if task.status == "completed" else None
        )

    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db)) -> None:
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
