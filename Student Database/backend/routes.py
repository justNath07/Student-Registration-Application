import json
import os
from flask import Blueprint, g, jsonify, request
import repository as repo
from auth import TOKEN_TTL_SECONDS, issue_token, require_auth
from errors import HttpError
from validation import is_iqama, validate_student

bp = Blueprint('students', __name__, url_prefix='/api/students')
DEMO_OTP = os.getenv('DEMO_OTP', '123456')  #simulated verification for the prototype

def read_json():
    raw = request.get_data()
    if not raw:
        return {}
    try:
        body = json.loads(raw)
    except ValueError:
        raise HttpError(400, 'Request body must be valid JSON.')
    return body if isinstance(body, dict) else {}

def read_iqama(body):
    value = body.get('iqamaNumber')
    iqama = value.strip() if isinstance(value, str) else ''
    if not is_iqama(iqama):
        raise HttpError(400, 'Iqama number must be exactly 10 digits.')
    return iqama

#POST /api/students/check: registration status only, never personal details
@bp.post('/check')
def check():
    found = repo.exists(read_iqama(read_json()))
    return jsonify({'exists': found, 'verificationRequired': found})

#POST /api/students/verify: simulated identity verification; returns a short-lived token
@bp.post('/verify')
def verify():
    body = read_json()
    iqama = read_iqama(body)
    if not repo.exists(iqama):
        raise HttpError(404, 'No registration found for this Iqama number.')
    if body.get('otp') != DEMO_OTP:
        raise HttpError(401, 'Invalid verification code.')
    return jsonify({'verified': True, 'token': issue_token(iqama), 'expiresIn': TOKEN_TTL_SECONDS})

#GET /api/students/me: the verified student's own profile
@bp.get('/me')
@require_auth
def me():
    student = repo.find_by_iqama(g.iqama_number)
    if not student:
        raise HttpError(404, 'Student record not found.')
    return jsonify(student)

#POST /api/students: new registration (duplicates are rejected by the UNIQUE constraint -> 409)
@bp.post('')
def register():
    student = validate_student(read_json())
    new_id = repo.create(student)
    return jsonify({'message': 'Registration successful.', 'id': new_id}), 201
#PUT /api/students/me: update the verified student's own profile(Iqama is read-only)
@bp.put('/me')
@require_auth
def update_me():
    body = read_json()
    if body.get('iqamaNumber') and body['iqamaNumber'] != g.iqama_number:
        raise HttpError(400, 'Iqama number cannot be changed.')
    student = validate_student({**body, 'iqamaNumber': g.iqama_number})
    if not repo.update(student):
        raise HttpError(404, 'Student record not found.')
    return jsonify({'message': 'Profile updated successfully.'})