"""
Vercel serverless entrypoint for the Flask API.

Vercel routes every /api/* request here (see vercel.json) and serves the
WSGI object named ``app``. The Flask application itself lives in
backend/app.py.
"""

import os
import sys

BACKEND_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "backend")
)

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import app  # noqa: E402,F401
