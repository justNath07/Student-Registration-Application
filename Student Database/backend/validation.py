import re
from datetime import date, datetime, timezone
from errors import HttpError
GENDERS = ['Male', 'Female']
LEVELS = ['Diploma', 'Bachelor', 'Master', 'PhD']
MIN_AGE = 15
EMAIL = re.compile(r'[^\s@]+@[^\s@]+\.[^\s@]+')
MOBILE = re.compile(r'05[0-9]{8}')
IQAMA = re.compile(r'[0-9]{10}')
DATE_FORMAT = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}')

#free-text fields and their maximum lengths(these match the database column sizes).
TEXT_FIELDS = {
    'firstName': 50, 'lastName': 50, 'nationality': 60, 'city': 60,
    'university': 120, 'specialization': 120, 'address': 200,
}

def is_iqama(value):
    return isinstance(value, str) and IQAMA.fullmatch(value) is not None

def _dob_error(dob):
    if not DATE_FORMAT.fullmatch(dob):
        return 'Date of birth must be in YYYY-MM-DD format.'
    try:
        born = datetime.strptime(dob, '%Y-%m-%d').date()
    except ValueError:
        return 'Date of birth is not a real date.'
    if born.year < 1900:
        return 'Date of birth must be 1900 or later.'
    today = datetime.now(timezone.utc).date()
    try:
        cutoff = today.replace(year=today.year - MIN_AGE)
    except ValueError:  # today is 29 February
        cutoff = date(today.year - MIN_AGE, 3, 1)
    return f'Student must be at least {MIN_AGE} years old.' if born > cutoff else None

def validate_student(data):
    """
    Validates and cleans a student payload. Returns only the known fields (trimmed),
    or raises a 400 HttpError listing every problem found.
    """
    data = data if isinstance(data, dict) else {}
    problems = {}
    student = {}

    def text(field):
        value = data.get(field)
        return value.strip() if isinstance(value, str) else ''

    student['iqamaNumber'] = text('iqamaNumber')
    if not is_iqama(student['iqamaNumber']):
        problems['iqamaNumber'] = 'Iqama number must be exactly 10 digits.'

    for field, maximum in TEXT_FIELDS.items():
        student[field] = text(field)
        if not student[field] and field != 'address':
            problems[field] = 'This field is required.'
        elif len(student[field]) > maximum:
            problems[field] = f'Must be at most {maximum} characters.'

    student['email'] = text('email')
    if not student['email']:
        problems['email'] = 'This field is required.'
    elif not EMAIL.fullmatch(student['email']) or len(student['email']) > 254:
        problems['email'] = 'Enter a valid email address.'

    student['mobile'] = text('mobile')
    if not student['mobile']:
        problems['mobile'] = 'This field is required.'
    elif not MOBILE.fullmatch(student['mobile']):
        problems['mobile'] = 'Mobile must be 10 digits starting with 05.'

    student['dob'] = text('dob')
    if not student['dob']:
        problems['dob'] = 'This field is required.'
    elif _dob_error(student['dob']):
        problems['dob'] = _dob_error(student['dob'])

    student['gender'] = text('gender')
    if student['gender'] not in GENDERS:
        problems['gender'] = f"Gender must be one of: {', '.join(GENDERS)}."

    student['educationLevel'] = text('educationLevel')
    if student['educationLevel'] not in LEVELS:
        problems['educationLevel'] = f"Education level must be one of: {', '.join(LEVELS)}."

    if problems:
        raise HttpError(400, 'Validation failed.', problems)
    return student