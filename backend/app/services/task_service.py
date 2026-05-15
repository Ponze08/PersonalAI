from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class ParsedTask:
    title: str
    description: str | None = None
    due_date: date | None = None
    priority: str = "normal"


TASK_PATTERNS = [
    re.compile(r"\bcreate (?:a )?task(?: to)? (?P<title>.+)", re.IGNORECASE | re.DOTALL),
    re.compile(r"\badd (?:a )?task(?: to)? (?P<title>.+)", re.IGNORECASE | re.DOTALL),
    re.compile(r"\bremind me to (?P<title>.+)", re.IGNORECASE | re.DOTALL),
]


def extract_task_request(message: str) -> ParsedTask | None:
    text = message.strip()
    for pattern in TASK_PATTERNS:
        match = pattern.search(text)
        if not match:
            continue
        title = _clean_title(match.group("title"))
        due_date = _extract_due_date(title)
        priority = _extract_priority(title)
        title = _strip_metadata(title)
        if title:
            return ParsedTask(title=title[:255], due_date=due_date, priority=priority)
    return None


def _extract_due_date(title: str) -> date | None:
    lowered = title.lower()
    today = date.today()
    if "tomorrow" in lowered:
        return today + timedelta(days=1)
    if "today" in lowered:
        return today
    match = re.search(r"\bdue (\d{4}-\d{2}-\d{2})\b", lowered)
    if match:
        return date.fromisoformat(match.group(1))
    return None


def _extract_priority(title: str) -> str:
    lowered = title.lower()
    if "high priority" in lowered or "urgent" in lowered:
        return "high"
    if "low priority" in lowered:
        return "low"
    return "normal"


def _strip_metadata(title: str) -> str:
    title = re.sub(r"\bdue \d{4}-\d{2}-\d{2}\b", "", title, flags=re.IGNORECASE)
    title = re.sub(r"\b(today|tomorrow)\b", "", title, flags=re.IGNORECASE)
    title = re.sub(r"\b(high priority|low priority|urgent)\b", "", title, flags=re.IGNORECASE)
    return _clean_title(title)


def _clean_title(title: str) -> str:
    title = re.sub(r"\s+", " ", title.strip())
    return title.rstrip(".")
