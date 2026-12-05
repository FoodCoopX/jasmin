"""The encoded JWT as simplejwt's stubs want it."""

from __future__ import annotations

from typing import cast

from rest_framework_simplejwt.tokens import Token


def encoded_token(raw_token: str) -> Token:
    """``raw_token`` typed for simplejwt.

    simplejwt annotates the encoded token taken by its token classes and
    ``TokenBackend.decode`` as its ``Token`` class, though they take the string
    the client sent. Nothing is converted.
    """
    return cast(Token, raw_token)
