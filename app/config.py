"""Central configuration. All values can be overridden with environment variables."""
import os
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Simulated gold rate used for rupee conversions (NOT a live rate).
GOLD_RATE_INR_PER_G = float(os.getenv("GOLD_RATE_INR_PER_G", "7400"))

# A return is flagged when loss exceeds the agreed wastage by more than this many percentage points.
WASTAGE_TOLERANCE_PP = float(os.getenv("WASTAGE_TOLERANCE_PP", "0.25"))

# Deadline agent warns this many days before the due date at the latest.
DEADLINE_WARN_DAYS = int(os.getenv("DEADLINE_WARN_DAYS", "3"))

# True when running as a Vercel serverless function (Vercel sets VERCEL=1).
ON_VERCEL = bool(os.getenv("VERCEL"))

# SQLite file that holds the ledger, alerts and messages. Use ":memory:" for a throwaway run.
# Vercel's file system is read-only except /tmp, so the ledger lives there on Vercel.
_DEFAULT_DB = "/tmp/karigarsetu.db" if ON_VERCEL else str(ROOT / "data" / "karigarsetu.db")
DB_PATH = os.getenv("KARIGARSETU_DB", _DEFAULT_DB)

# How browsers get live updates: "sse" (Server-Sent Events, for a normal server) or
# "poll" (short polling of /api/events, for serverless hosts such as Vercel).
REALTIME = os.getenv("KARIGARSETU_REALTIME", "poll" if ON_VERCEL else "sse")

# "Today" for the app. Defaults to the real date. The simulated history is shifted so that it
# always ends around this day, with some orders still with karigars.
DEMO_TODAY = date.fromisoformat(os.getenv("DEMO_TODAY", date.today().isoformat()))

# The simulated dataset was generated as if "today" were this date; seed.py shifts it to DEMO_TODAY.
DATASET_ANCHOR = date(2026, 10, 20)

# Optional Lyzr agent used as a fallback by the Intake Agent and the Copilot.
LYZR_API_KEY = os.getenv("LYZR_API_KEY", "")
LYZR_AGENT_ID = os.getenv("LYZR_AGENT_ID", "")
LYZR_API_URL = os.getenv("LYZR_API_URL", "https://agent-prod.studio.lyzr.ai/v3/inference/chat/")

# Design categories: agreed wastage %, typical working days, labour (INR per gram).
CATEGORIES = {
    "chain":       {"agreed_wastage_pct": 2.5, "base_days": 6,  "labour_per_g": 90},
    "bangle":      {"agreed_wastage_pct": 2.5, "base_days": 8,  "labour_per_g": 110},
    "ring":        {"agreed_wastage_pct": 3.0, "base_days": 4,  "labour_per_g": 180},
    "haar":        {"agreed_wastage_pct": 3.0, "base_days": 12, "labour_per_g": 150},
    "mangalsutra": {"agreed_wastage_pct": 3.0, "base_days": 8,  "labour_per_g": 120},
    "jhumka":      {"agreed_wastage_pct": 4.0, "base_days": 7,  "labour_per_g": 200},
}
