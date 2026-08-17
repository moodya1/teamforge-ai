"""Server-side document text extraction (provider-agnostic)."""
import io


SUPPORTED = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "text/plain": "txt",
    "text/markdown": "txt",
}

EXT_MAP = {".pdf": "pdf", ".docx": "docx", ".txt": "txt", ".md": "txt"}


def detect_kind(filename: str, content_type: str | None) -> str | None:
    if content_type in SUPPORTED:
        return SUPPORTED[content_type]
    lower = (filename or "").lower()
    for ext, kind in EXT_MAP.items():
        if lower.endswith(ext):
            return kind
    return None


def extract_text(kind: str, data: bytes) -> str:
    if kind == "pdf":
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(data))
        return "\n".join((p.extract_text() or "") for p in reader.pages).strip()
    if kind == "docx":
        import docx
        d = docx.Document(io.BytesIO(data))
        return "\n".join(p.text for p in d.paragraphs).strip()
    # txt / md
    return data.decode("utf-8", errors="ignore").strip()
