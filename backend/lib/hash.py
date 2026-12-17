"""Cryptographic SHA-256 hashing helpers."""

import hashlib


def sha256_bytes(data: bytes) -> str:
    """Return lowercase 64-character hex SHA-256 digest of raw bytes."""
    return hashlib.sha256(data).hexdigest()
