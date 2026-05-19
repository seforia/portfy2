from __future__ import annotations

import hashlib
import secrets
import time
from typing import Any

users: dict[str, dict[str, Any]] = {}
tokens: dict[str, str] = {}

def _hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    return salt + ':' + hashlib.sha256((salt + password).encode()).hexdigest()

def _verify_password(password: str, hashed: str) -> bool:
    salt, h = hashed.split(':', 1)
    return h == hashlib.sha256((salt + password).encode()).hexdigest()

def register_user(email: str, password: str, display_name: str) -> dict[str, Any]:
    email = email.strip().lower()
    if email in users:
        raise ValueError('Bu email zaten kayıtlı')
    if len(password) < 6:
        raise ValueError('Şifre en az 6 karakter olmalı')
    if len(display_name.strip()) < 2:
        raise ValueError('İsim en az 2 karakter olmalı')
    user_id = secrets.token_hex(16)
    users[email] = {
        'id': user_id,
        'email': email,
        'password': _hash_password(password),
        'display_name': display_name.strip()[:32],
        'created_at': time.time(),
    }
    return {'id': user_id, 'email': email, 'display_name': display_name.strip()[:32]}

def login_user(email: str, password: str) -> str | None:
    email = email.strip().lower()
    user = users.get(email)
    if not user or not _verify_password(password, user['password']):
        return None
    token = secrets.token_hex(32)
    tokens[token] = user['id']
    return token

def get_user_by_token(token: str) -> dict[str, Any] | None:
    user_id = tokens.get(token)
    if not user_id:
        return None
    for user in users.values():
        if user['id'] == user_id:
            return {
                'id': user['id'],
                'email': user['email'],
                'display_name': user['display_name'],
            }
    return None

def logout_user(token: str) -> None:
    tokens.pop(token, None)


def list_registered_users() -> list[dict[str, Any]]:
    return [
        {
            'id': user['id'],
            'email': user['email'],
            'display_name': user['display_name'],
        }
        for user in users.values()
    ]
