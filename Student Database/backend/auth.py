import os
from datetime import datetime, timedelta, timezone
from functools import wraps
import jwt
from flask import g, request
from errors import HttpError

TOKEN_TTL_SECONDS = 15 * 60

def issue_token(iqama_number):
    """Issued after identity verification; the Iqama number is the token's subject."""
    now = datetime.now(timezone.utc)
    payload = {'sub': iqama_number, 'iat': now, 'exp': now + timedelta(seconds=TOKEN_TTL_SECONDS)}
    return jwt.encode(payload, os.environ['JWT_SECRET'], algorithm='HS256')

def require_auth(view):
    """Decorator: only a verified student may read or update their own record."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        parts = request.headers.get('Authorization', '').split(' ')
        scheme, token = (parts + ['', ''])[:2]
        if scheme != 'Bearer' or not token:
            raise HttpError(401, 'Identity verification required. Send "Authorization: Bearer <token>".')
        try:
            g.iqama_number = jwt.decode(token, os.environ['JWT_SECRET'], algorithms=['HS256'])['sub']
        except (jwt.PyJWTError, KeyError):
            raise HttpError(401, 'Session expired or invalid. Please verify your identity again.')
        return view(*args, **kwargs)

    return wrapper