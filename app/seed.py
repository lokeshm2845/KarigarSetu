"""Loads the simulated dataset into the ledger, shifted so its history ends around `today`."""
from __future__ import annotations

import json
from datetime import date, datetime, time, timedelta
from pathlib import Path

from . import config
from .agents import settlement, wastage_guard
from .ledger import Ledger
from .i18n import t as tr
from .names import local_name
from .orchestrator import KarigarSetu

DATA = Path(__file__).resolve().parents[1] / "data" / "dummy_dataset.json"
# App language per karigar for the demo: a workshop in Karnataka with karigars from across India.
# (The dataset's own `language` field is the language of their simulated voice notes and is not changed.)
APP_LANGUAGE = {"K01": "kn", "K02": "kn", "K03": "te", "K04": "mr", "K05": "hi", "K06": "ta",
                "K07": "raj", "K08": "ml", "K09": "gu", "K10": "kn", "K11": "bn", "K12": "pa"}
DATE_FIELDS = ("issued_on", "due_date", "occasion_date", "returned_on", "baseline_paid_on", "ks_paid_on")



def load_dataset() -> dict:
    if not DATA.exists():
        import runpy
        runpy.run_path(str(DATA.parent / "generate_dummy_data.py"), run_name="__main__")
    return json.loads(DATA.read_text(encoding="utf-8"))


def shifted_dataset(today: date) -> dict:
    """The dataset with every date moved so that its anchor day becomes `today`."""
    data = load_dataset()
    delta = today - config.DATASET_ANCHOR
    if delta.days:
        for o in data["orders"]:
            for f in DATE_FIELDS:
                if o.get(f):
                    o[f] = (date.fromisoformat(o[f]) + delta).isoformat()
    return data


def open_ledger(today: date, db_path: str) -> KarigarSetu:
    """Opens the database; seeds it from the simulated dataset only if it is empty."""
    data = shifted_dataset(today)
    ledger = Ledger(db_path)
    ks = KarigarSetu(ledger, data["jeweller"], data["karigars"], publish=False)
    if not ledger.entries():
        _seed(ks, data, today)
    ks.publish = True
    return ks


def build_app_state(today: date, db_path: str = ":memory:") -> KarigarSetu:
    return open_ledger(today, db_path)


def _seed(ks: KarigarSetu, data: dict, today: date) -> None:
    ledger = ks.ledger
    t = today.isoformat()
    events = []
    for o in data["orders"]:
        if o["issued_on"] <= t:
            events.append((o["issued_on"], 0, "ISSUE", o))
        if o["returned_on"] <= t:
            events.append((o["returned_on"], 1, "RETURN", o))
    events.sort(key=lambda e: (e[0], e[1], e[3]["order_id"]))

    due_settlements: list[tuple[str, dict]] = []

    def flush(until: str) -> None:
        due_settlements.sort(key=lambda s: (s[0], s[1]["order_id"]))
        while due_settlements and due_settlements[0][0] <= until:
            paid_on, draft = due_settlements.pop(0)
            ledger.record_both("SETTLEMENT", draft, paid_on)

    for day, _, kind, o in events:
        flush(day)
        if kind == "ISSUE":
            ledger.record_both("ISSUE", {k: o[k] for k in (
                "order_id", "karigar_id", "karigar_name", "item", "karat", "issued_g", "issued_on",
                "due_date", "occasion_date", "agreed_wastage_pct", "labour_inr")}, day)
        else:
            ledger.record_both("RETURN", {"order_id": o["order_id"], "karigar_id": o["karigar_id"],
                                          "piece_g": o["piece_g"], "scrap_g": o["scrap_g"], "date": day}, day)
            current = ks.orders()[o["order_id"]]
            check = wastage_guard.check(current, ks.history_excess(o["karigar_id"], exclude=o["order_id"]))
            if check["flag"]:
                ks._alert("WASTAGE", o["order_id"], check["message"], day, excess_g=check["excess_g"])
            elif o["ks_paid_on"] <= t:
                due_settlements.append((o["ks_paid_on"],
                                        settlement.draft(current, ks.karigars[o["karigar_id"]], o["ks_paid_on"])))
    flush(t)
    issued_ids = [int(o["order_id"][1:]) for o in data["orders"]]
    ledger.set_meta("max_order_id", max(issued_ids))   # live orders continue after the simulated ones
    ks.daily_check(today)
    welcome_at = datetime.combine(today - timedelta(days=1), time(9, 30))
    for k in ks.karigars.values():
        lang = APP_LANGUAGE.get(k["id"], k.get("language", "en"))
        ledger.set_meta(f"lang:{k['id']}", lang)
        ledger.add_message(k["id"], "KS", tr("welcome", lang, name=local_name(k["name"], lang)),
                           tr("welcome", "en", name=k["name"]), lang, "text", at=welcome_at)
    ledger.add_message(ks.jeweller["id"], "KS",
                       "Welcome to KarigarSetu. Speak or type a gold issue, for example "
                       "“Ravi ge 42.350 gram 22 carat haar 15 January”. Ask the Copilot anything about your karigars.",
                       None, "en", "text", at=welcome_at)
