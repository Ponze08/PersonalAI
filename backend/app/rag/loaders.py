from io import BytesIO
from pathlib import Path

from fastapi import UploadFile
from pypdf import PdfReader

SUPPORTED_EXTENSIONS = {".txt", ".md", ".pdf"}


async def extract_upload_text(file: UploadFile) -> tuple[str, bytes]:
    raw = await file.read()
    extension = Path(file.filename or "").suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        raise ValueError("Only .txt, .md, and .pdf files are supported.")

    if extension == ".pdf":
        reader = PdfReader(BytesIO(raw))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
        return text.strip(), raw

    for encoding in ("utf-8", "utf-8-sig", "latin-1"):
        try:
            return raw.decode(encoding).strip(), raw
        except UnicodeDecodeError:
            continue
    raise ValueError("Could not decode text file.")
