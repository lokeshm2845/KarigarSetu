"""Copilot Agent: answers the jeweller's questions about their own ledger in plain language.

Built-in intents run offline over the confirmed ledger. Anything else goes to the Lyzr agent
(when configured) together with a compact summary of the shop's current state.
"""
from __future__ import annotations

import json
import re

from .. import config

HELP = ("Try asking: “summary”, “which orders are at risk?”, “any wastage flags?”, "
        "“gold with Ravi”, “who are my most reliable karigars?”, or “what payments are due?”.")


def _fmt_orders(orders: list[dict], limit: int = 6) -> str:
    rows = [f"#{o['order_id']} {o['item']} {o['issued_g']:.3f} g, due {o['due_date']}" for o in orders[:limit]]
    more = f" (+{len(orders) - limit} more)" if len(orders) > limit else ""
    return "; ".join(rows) + more


def answer(question: str, ks) -> dict:
    q = question.lower().strip()
    orders = list(ks.orders().values())
    open_o = [o for o in orders if o["status"] == "WITH_KARIGAR"]
    alerts = ks.ledger.alerts()

    for k in ks.karigars.values():
        if re.search(r"\b" + re.escape(k["name"].lower()) + r"\b", q):
            mine = [o for o in open_o if o["karigar_id"] == k["id"]]
            tp = ks.trust(k["id"])
            grams = sum(o["issued_g"] for o in mine)
            text = (f"{k['name']} holds {grams:.3f} g across {len(mine)} open order(s)"
                    + (f": {_fmt_orders(mine)}." if mine else ".")
                    + f" Trust score {tp.get('score', '–')}/100, {tp.get('orders_completed', 0)} orders completed.")
            return {"intent": "karigar", "answer": text, "karigar_id": k["id"]}

    if any(w in q for w in ("risk", "late", "deadline", "overdue", "delay")):
        d = [a for a in alerts if a["kind"] == "DEADLINE"]
        text = (f"{len(d)} order(s) need attention: " + " ".join(f"#{a['order_id']}: {a['message']}" for a in d[:5])) \
            if d else "No orders are at risk right now."
        return {"intent": "deadlines", "answer": text}

    if any(w in q for w in ("wastage", "flag", "loss", "missing", "short")):
        w = [a for a in alerts if a["kind"] == "WASTAGE"]
        total = sum(a.get("excess_g", 0) or 0 for a in w)
        text = (f"{len(w)} return(s) are over the agreed wastage, {total:.2f} g in total: "
                + "; ".join(f"#{a['order_id']} ({a.get('excess_g', 0):+.2f} g)" for a in w[:6])) \
            if w else "No open wastage flags. Every return is within the agreed wastage."
        return {"intent": "wastage", "answer": text}

    if any(w in q for w in ("reliable", "best", "top", "trust", "rank")):
        ranked = sorted((ks.trust(k) for k in ks.karigars), key=lambda t: t.get("score") or 0, reverse=True)
        text = "Most reliable karigars: " + ", ".join(f"{t['name']} ({t['score']}/100)" for t in ranked[:3]) + "."
        return {"intent": "trust", "answer": text}

    if any(w in q for w in ("pay", "payment", "settle", "due", "labour", "owe")):
        ret = [o for o in orders if o["status"] == "RETURNED"]
        text = (f"{len(ret)} returned order(s) are waiting for settlement, labour ₹{sum(o['labour_inr'] for o in ret):,} "
                f"in total: {_fmt_orders(ret)}.") if ret else "No payments are pending. All returned orders are settled."
        return {"intent": "payments", "answer": text}

    if any(w in q for w in ("summary", "today", "overview", "status", "how", "kya", "hegide")):
        grams = sum(o["issued_g"] for o in open_o)
        text = (f"{len(open_o)} order(s) with karigars, holding {grams:.1f} g of gold. "
                f"{sum(1 for a in alerts if a['kind'] == 'WASTAGE')} wastage flag(s) and "
                f"{sum(1 for a in alerts if a['kind'] == 'DEADLINE')} deadline alert(s) are open. "
                f"Ledger integrity: {'intact' if ks.ledger.verify()['ok'] else 'BROKEN'}.")
        return {"intent": "summary", "answer": text}

    llm = _ask_lyzr(question, ks, open_o, alerts)
    if llm:
        return {"intent": "lyzr", "answer": llm}
    return {"intent": "help", "answer": HELP}


def _ask_lyzr(question: str, ks, open_o: list[dict], alerts: list[dict]) -> str | None:
    if not (config.LYZR_API_KEY and config.LYZR_AGENT_ID):
        return None
    import urllib.request
    context = {
        "open_orders": [{k: o[k] for k in ("order_id", "karigar_name", "item", "issued_g", "due_date")} for o in open_o[:40]],
        "alerts": [{k: a[k] for k in ("kind", "order_id", "message")} for a in alerts[:20]],
    }
    body = {"user_id": "karigarsetu-prototype", "agent_id": config.LYZR_AGENT_ID, "session_id": "karigarsetu-copilot",
            "message": ("You help a small Indian jeweller understand gold job-work. Answer briefly using ONLY this data:\n"
                        + json.dumps(context) + "\nQuestion: " + question)}
    req = urllib.request.Request(config.LYZR_API_URL, data=json.dumps(body).encode("utf-8"),
                                 headers={"Content-Type": "application/json", "x-api-key": config.LYZR_API_KEY},
                                 method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8")).get("response")
    except Exception:
        return None
