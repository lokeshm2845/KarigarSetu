"""Vercel entrypoint: exposes the FastAPI app as a Python serverless function.

vercel.json rewrites every path to this function, so the whole app (web UI + API) is served here.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app  # noqa: E402,F401
