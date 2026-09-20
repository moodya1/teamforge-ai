"""Encryption helpers for storing workspace-provided (BYOK) API keys at rest.

Keys are encrypted with Fernet (symmetric, authenticated) using a secret
stored in BYOK_ENCRYPTION_KEY (backend/.env). Never log or return decrypted
key material to the frontend — only masked previews are safe to expose.
"""
import os
from cryptography.fernet import Fernet, InvalidToken

_RAW_KEY = os.environ.get("BYOK_ENCRYPTION_KEY", "")
_fernet = Fernet(_RAW_KEY.encode()) if _RAW_KEY else None


def encrypt_key(plain_text: str) -> str:
    if not _fernet:
        raise RuntimeError("BYOK_ENCRYPTION_KEY is not configured on the server.")
    return _fernet.encrypt(plain_text.strip().encode()).decode()


def decrypt_key(token: str) -> str:
    if not _fernet:
        raise RuntimeError("BYOK_ENCRYPTION_KEY is not configured on the server.")
    try:
        return _fernet.decrypt(token.encode()).decode()
    except InvalidToken as e:
        raise ValueError("Stored key could not be decrypted.") from e


def mask_key(plain_text: str) -> str:
    """Return a short, safe-to-display preview like 'sk-ant-...ab12'."""
    s = plain_text.strip()
    if len(s) <= 10:
        return "•" * len(s)
    return f"{s[:7]}...{s[-4:]}"
