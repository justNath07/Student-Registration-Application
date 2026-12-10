#All SQL lives here. Every value is passed as a parameter (?): never concatenated into the query.
from contextlib import closing
from datetime import date

from db import get_connection

#column names are camelCased so the API returns the same field names the frontend uses.
COLUMNS = """
    IqamaNumber AS iqamaNumber, FirstName AS firstName, LastName AS lastName,
    CONVERT(char(10), DateOfBirth, 23) AS dob, Gender AS gender, Nationality AS nationality,
    Email AS email, Mobile AS mobile, City AS city, COALESCE(Address, '') AS address,
    University AS university, Specialization AS specialization, EducationLevel AS educationLevel"""


def _values(s):
    """Parameters in the same order as the INSERT column list."""
    return [
        s['iqamaNumber'], s['firstName'], s['lastName'], date.fromisoformat(s['dob']),
        s['gender'], s['nationality'], s['email'], s['mobile'], s['city'],
        s['address'] or None, s['university'], s['specialization'], s['educationLevel'],
    ]

def _fetch_one(query, params):
    with closing(get_connection()) as conn:
        cursor = conn.cursor()
        cursor.execute(query, params)
        row = cursor.fetchone()
        if row is None:
            return None
        return dict(zip([column[0] for column in cursor.description], row))

def exists(iqama_number):
    return _fetch_one('SELECT 1 AS found FROM dbo.Students WHERE IqamaNumber = ?', [iqama_number]) is not None

def find_by_iqama(iqama_number):
    return _fetch_one(f'SELECT {COLUMNS} FROM dbo.Students WHERE IqamaNumber = ?', [iqama_number])

def create(student):
    with closing(get_connection()) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO dbo.Students
                   (IqamaNumber, FirstName, LastName, DateOfBirth, Gender, Nationality, Email, Mobile,
                    City, Address, University, Specialization, EducationLevel)
               OUTPUT INSERTED.Id
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            _values(student),
        )
        return cursor.fetchone()[0]

def update(student):
    """Updates everything except the Iqama number (it is only used to find the row)."""
    values = _values(student)
    with closing(get_connection()) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """UPDATE dbo.Students SET
                   FirstName = ?, LastName = ?, DateOfBirth = ?, Gender = ?,
                   Nationality = ?, Email = ?, Mobile = ?, City = ?,
                   Address = ?, University = ?, Specialization = ?,
                   EducationLevel = ?, UpdatedAt = SYSUTCDATETIME()
               WHERE IqamaNumber = ?""",
            values[1:] + [values[0]],
        )
        return cursor.rowcount > 0