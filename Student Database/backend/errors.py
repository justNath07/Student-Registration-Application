import re
import pyodbc
from flask import jsonify, request
from werkzeug.exceptions import HTTPException

class HttpError(Exception):
    """An error that carries an HTTP status code and a safe message for the client."""
    def __init__(self, status, message, details=None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.details = details

def _json_error(status, message, details=None):
    body = {'error': message}
    if details is not None:
        body['details'] = details
    return jsonify(body), status


#sql Server unique-constraint violations (2627 / 2601):duplicate Iqama number
_DUPLICATE = re.compile(r'\((2627|2601)\)')


def register_error_handlers(app):
    """Every failure becomes a clear JSON response, never a stack trace."""

    @app.errorhandler(HttpError)
    def handle_http_error(err):
        return _json_error(err.status, err.message, err.details)

    @app.errorhandler(HTTPException)
    def handle_http_exception(err):
        if request.path.startswith('/api'):
            if err.code == 404:
                return _json_error(404, 'Endpoint not found.')
            if err.code == 413:
                return _json_error(413, 'Request body is too large.')
            return _json_error(err.code, err.description)
        return err  # non-API pages keep the default response

    @app.errorhandler(pyodbc.IntegrityError)
    def handle_integrity(err):
        if _DUPLICATE.search(str(err)):
            return _json_error(409, 'A student with this Iqama number is already registered.')
        app.logger.error('Database integrity error: %s', err)
        return _json_error(500, 'Unexpected server error.')

    @app.errorhandler(pyodbc.OperationalError)
    @app.errorhandler(pyodbc.InterfaceError)
    def handle_db_unavailable(err):
        app.logger.error('Database unavailable: %s', err)
        return _json_error(503, 'The database is unavailable. Please try again later.')

    @app.errorhandler(Exception)
    def handle_unexpected(err):
        app.logger.exception(err)
        return _json_error(500, 'Unexpected server error.')