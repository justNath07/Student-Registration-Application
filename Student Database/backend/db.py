import os
import pyodbc
def _connection_string():
    server = os.getenv('DB_SERVER', 'localhost')
    instance = os.getenv('DB_INSTANCE')
    #a named instance (SQLEXPRESS) is found through sql Browser,so it must not also get a port.
    if instance:
        server = f'{server}\\{instance}'
    else:
        server = f"{server},{os.getenv('DB_PORT') or 1433}"

    driver = os.getenv('DB_DRIVER', 'ODBC Driver 18 for SQL Server')
    password = os.getenv('DB_PASSWORD', '').replace('}', '}}')  #braces protect special characters
    return (
        f'DRIVER={{{driver}}};SERVER={server};'
        f"DATABASE={os.getenv('DB_NAME', 'StudentRegistration')};"
        f"UID={os.getenv('DB_USER', '')};PWD={{{password}}};"
        'Encrypt=no;TrustServerCertificate=yes;'  #local development settings
    )

def get_connection():
    """Opens a connection. pyodbc reuses connections through ODBC's built-in pooling."""
    return pyodbc.connect(_connection_string(), autocommit=True, timeout=10)