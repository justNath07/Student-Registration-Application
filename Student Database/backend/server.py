import os
import sys
from pathlib import Path

from dotenv import load_dotenv

BASE = Path(__file__).resolve().parent
load_dotenv(BASE / '.env')  #must run first so the other modules can read the environment

from flask import Flask, redirect, send_from_directory  #noqa: E402
from flask_cors import CORS  #noqa: E402

from errors import register_error_handlers  #noqa: E402
from routes import bp  #noqa: E402

if not os.getenv('JWT_SECRET'):
    print('JWT_SECRET is missing. Copy .env.example to .env and fill it in.', file=sys.stderr)
    sys.exit(1)

FRONTEND = BASE.parent / 'frontend'

app = Flask(__name__, static_folder=None)
app.url_map.strict_slashes = False
app.config['MAX_CONTENT_LENGTH'] = 10 * 1024  #same 10kb limit as before
CORS(app)  #bearer tokens (no cookies), so open CORS is fine for the prototype

app.register_blueprint(bp)
register_error_handlers(app)


#optional convenience: serve the frontend from the same server at http://localhost:3000
@app.get('/')
def index():
    return redirect('/student.html')

@app.get('/<path:filename>')
def frontend(filename):
    return send_from_directory(FRONTEND, filename)

if __name__ == '__main__':
    port = int(os.getenv('PORT', 3000))
    print(f'Student API running at http://localhost:{port}')
    app.run(port=port)