from __future__ import annotations

import re

SENSITIVE_TERMS = {
    "password",
    "passcode",
    "secret",
    "api key",
    "apikey",
    "token",
    "ssn",
    "social security",
    "credit card",
    "card number",
    "private key",
    "seed phrase",
}

MEMORY_PATTERNS = [
    re.compile(r"\bremember that (?P<content>.+)", re.IGNORECASE | re.DOTALL),
    re.compile(r"\bplease remember (?P<content>.+)", re.IGNORECASE | re.DOTALL),
    re.compile(r"\bsave this memory[:\s]+(?P<content>.+)", re.IGNORECASE | re.DOTALL),
]


def extract_memory_request(message: str) -> str | None:
    for pattern in MEMORY_PATTERNS:
        match = pattern.search(message.strip())
        if match:
            return _clean_memory(match.group("content"))
    return None


def looks_sensitive(content: str) -> bool:
    lowered = content.lower()
    return any(term in lowered for term in SENSITIVE_TERMS)


def _clean_memory(content: str) -> str:
    content = content.strip()
    content = re.sub(r"\s+", " ", content)
    return content.rstrip(".")
