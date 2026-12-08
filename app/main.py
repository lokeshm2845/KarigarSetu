"""FastAPI server: REST + live Server-Sent Events for the jeweller console and the karigar app.

Run:  uvicorn app.main:app --reload   then open http://127.0.0.1:8000
"""
from __future__ import annotations

import asyncio
import json
import os
import threading
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import config
from .agents import copilot, deadline, refinery
from .events import BUS
from .i18n import LANGS
from .ledger import Ledger, _canon
from .seed import open_ledger

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
RESULTS = ROOT / "data" / "results.json"



@asynccontextmanager
async def lifespan(_app):
    await asyncio.to_thread(ks)      # seed or open the ledger before the first request
    yield


app = FastAPI(title="KarigarSetu", version="0.2.0", lifespan=lifespan,
              description="Agentic two-party gold job-work ledger (prototype, simulated data).")
app.mount("/static", StaticFiles(directory=WEB), name="static")

LOCK = threading.RLock()     # one writer at a time across the multi-step agent flows
STATE: dict = {}


def today() -> date:
    return config.DEMO_TODAY


def _boot() -> None:
    STATE["ks"] = open_ledger(today(), config.DB_PATH)


def ks():
    if "ks" not in STATE:
        with LOCK:
            if "ks" not in STATE:
                _boot()
    return STATE["ks"]



# ------------------------------------------------------------------ models
class Message(BaseModel):
    role: str            # "jeweller" or "karigar"
    sender_id: str       # "J01" or a karigar id such as "K01"
    text: str


class Reply(BaseModel):
    party: str           # "jeweller" or "karigar"
    pending_id: int
    text: str


class Reconcile(BaseModel):
    recovered_pure_g: float


class Question(BaseModel):
    question: str


class Lang(BaseModel):
    karigar_id: str
    lang: str


# ------------------------------------------------------------------ pages
@app.get("/", include_in_schema=False)
def index():
    return FileResponse(WEB / "index.html")


@app.get("/healthz", include_in_schema=False)
def health():
    return {"ok": True}


# ------------------------------------------------------------------ live events
@app.get("/api/config")
def client_config():
    return {"realtime": config.REALTIME}


@app.get("/api/events")
def events(after: int = -1):
    """Polling alternative to /api/stream, used on serverless hosts."""
    seq, evs, resync = BUS.since(after)
    return {"seq": seq, "events": [json.loads(e) for e in evs], "resync": resync}


@app.get("/api/stream")
async def stream(request: Request):
    q = BUS.subscribe()

    async def gen():
        try:
            yield "retry: 3000\n\n"
            yield f"data: {json.dumps({'kind': 'hello', 'data': {}})}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    ev = await asyncio.wait_for(q.get(), timeout=15)
                    yield f"data: {ev}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            BUS.unsubscribe(q)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ------------------------------------------------------------------ reads
@app.get("/api/languages")
def languages():
    return [{"code": c, "native": n, "english": e, "speech": sp} for c, (n, e, sp) in LANGS.items()]


@app.get("/api/summary")
def summary():
    s = ks()
    orders = list(s.orders().values())
    open_orders = [o for o in orders if o["status"] == "WITH_KARIGAR"]
    alerts = s.ledger.alerts()
    settled = [o for o in orders if o["status"] == "SETTLED"]
    return {
        "today": today().isoformat(),
        "jeweller": s.jeweller,
        "orders_total": len(orders),
        "orders_open": len(open_orders),
        "gold_with_karigars_g": round(sum(o["issued_g"] for o in open_orders), 3),
        "awaiting_settlement": sum(1 for o in orders if o["status"] == "RETURNED"),
        "settled": len(settled),
        "labour_paid_inr": sum(o["settlement"]["net_payable_inr"] for o in settled),
        "open_alerts": len(alerts),
        "wastage_flags": sum(1 for a in alerts if a["kind"] == "WASTAGE"),
        "deadline_alerts": sum(1 for a in alerts if a["kind"] == "DEADLINE"),
        "pending": len(s.ledger.pending()),
        "ledger": s.ledger.verify(),
        "karigars": len(s.karigars),
        "gold_rate_inr_per_g": config.GOLD_RATE_INR_PER_G,
        "lyzr": bool(config.LYZR_API_KEY and config.LYZR_AGENT_ID),
        "simulated": True,
    }


def _karigar_card(kid: str) -> dict:
    s = ks()
    k = s.karigars[kid]
    mine = [o for o in s.orders().values() if o["karigar_id"] == kid]
    open_o = [o for o in mine if o["status"] == "WITH_KARIGAR"]
    return {**{x: v for x, v in k.items() if x not in ("speed", "honesty")},
            "language": s.lang(kid),
            "trust": s.trust(kid),
            "open_orders": len(open_o),
            "gold_held_g": round(sum(o["issued_g"] for o in open_o), 3),
            "alerts": sum(1 for a in s.ledger.alerts() if a["karigar_id"] == kid)}


@app.get("/api/karigars")
def karigars():
    return [_karigar_card(kid) for kid in ks().karigars]


@app.get("/api/karigars/{kid}")
def karigar_account(kid: str):
    s = ks()
    if kid not in s.karigars:
        raise HTTPException(404, "unknown karigar")
    mine = sorted((o for o in s.orders().values() if o["karigar_id"] == kid),
                  key=lambda o: o["issued_on"], reverse=True)
    earned = sum(o["settlement"]["net_payable_inr"] for o in mine if o["settlement"])
    due = [o for o in mine if o["status"] == "RETURNED"]
    pend = [p for p in s.ledger.pending() if p["payload"].get("karigar_id") == kid]
    return {**_karigar_card(kid), "orders": mine[:40], "earned_inr": earned,
            "awaiting_payment_inr": sum(o["labour_inr"] for o in due), "pending": pend}


@app.get("/api/passport/{kid}")
def passport(kid: str):
    s = ks()
    if kid not in s.karigars:
        raise HTTPException(404, "unknown karigar")
    tp = s.trust(kid)
    v = s.ledger.verify()
    seqs = [o["issue_seq"] for o in s.orders().values() if o["karigar_id"] == kid and o.get("returned_on")]
    return {**tp, "language": s.lang(kid), "ledger_head": v.get("head"), "ledger_ok": v["ok"],
            "entries_referenced": len(seqs), "issued_by": s.jeweller["name"], "as_of": today().isoformat()}


@app.get("/api/orders")
def orders(status: str | None = None, karigar_id: str | None = None):
    rows = sorted(ks().orders().values(), key=lambda o: (o["issued_on"], o["order_id"]), reverse=True)
    return [o for o in rows if (not status or o["status"] == status) and (not karigar_id or o["karigar_id"] == karigar_id)]


@app.get("/api/orders/{oid}")
def order(oid: str):
    s = ks()
    o = s.orders().get(oid)
    if not o:
        raise HTTPException(404, "unknown order")
    entries = [e for e in s.ledger.entries() if e["payload"].get("order_id") == oid]
    d = deadline.assess(o, today(), s.history_speed(o["karigar_id"])) if o["status"] == "WITH_KARIGAR" else None
    return {**o, "entries": entries, "deadline": d}


@app.get("/api/alerts")
def alerts(open_only: bool = True):
    return ks().ledger.alerts(open_only)


@app.get("/api/pending")
def pending():
    return ks().ledger.pending()


@app.get("/api/pending/status")
def pending_status(ids: str = ""):
    out = {}
    for x in ids.split(","):
        if x.strip().isdigit():
            p = ks().ledger.get_pending(int(x))
            if p:
                out[x.strip()] = {k: p[k] for k in ("status", "jeweller_ok", "karigar_ok", "entry_type")}
    return out


@app.get("/api/ledger")
def ledger(limit: int = 60):
    return ks().ledger.entries()[-limit:][::-1]


@app.get("/api/ledger/verify")
def verify():
    return ks().ledger.verify()


@app.post("/api/ledger/tamper-test")
def tamper_test():
    """Copies the ledger into memory, secretly edits one confirmed entry there, and re-verifies.

    The real ledger is never touched. Shows that a single changed gram breaks the chain."""
    s = ks()
    with LOCK:
        copy = Ledger(":memory:")
        s.ledger.conn.backup(copy.conn)
    entries = copy.entries()
    target = next((e for e in reversed(entries) if e["entry_type"] == "ISSUE"), None)
    if target is None:
        return {"ok": True, "message": "Ledger is empty."}
    before = target["payload"]["issued_g"]
    after = round(before - 1.0, 3)
    tampered = {**target["payload"], "issued_g": after}
    copy.conn.execute("DROP TRIGGER chain_no_update")
    copy.conn.execute("UPDATE chain SET payload = ? WHERE seq = ?",
                      (_canon(tampered), target["seq"]))
    result = copy.verify()
    copy.close()
    return {"original": s.ledger.verify(), "tampered": result, "seq": target["seq"],
            "order_id": target["payload"]["order_id"], "changed": f"issued_g {before} → {after}",
            "message": (f"Someone quietly removed 1 g from order #{target['payload']['order_id']} (entry {target['seq']}). "
                        f"Verification breaks at entry {result['broken_at']}: the change is caught.")}


@app.get("/api/trust/{kid}")
def trust(kid: str):
    if kid not in ks().karigars:
        raise HTTPException(404, "unknown karigar")
    return ks().trust(kid)


@app.get("/api/messages/{thread}")
def messages(thread: str, limit: int = 80):
    return ks().ledger.messages(thread, limit)


@app.get("/api/analytics")
def analytics():
    s = ks()
    orders = list(s.orders().values())
    weekly: dict[str, float] = defaultdict(float)
    start = today() - timedelta(weeks=12)
    for o in orders:
        d = date.fromisoformat(o["issued_on"])
        if d >= start:
            wk = (d - timedelta(days=d.weekday())).isoformat()
            weekly[wk] += o["issued_g"]
    per_k = []
    for kid, k in s.karigars.items():
        done = [o for o in orders if o["karigar_id"] == kid and o.get("returned_on")]
        if not done:
            continue
        excess = [o["loss_pct"] - o["agreed_wastage_pct"] for o in done]
        on_time = sum(o["returned_on"] <= o["due_date"] for o in done) / len(done)
        per_k.append({"id": kid, "name": k["name"], "orders": len(done),
                      "avg_excess_pp": round(sum(excess) / len(excess), 2), "on_time": round(on_time, 3),
                      "score": s.trust(kid)["score"]})
    status = defaultdict(int)
    for o in orders:
        status[o["status"]] += 1
    items = defaultdict(float)
    for o in orders:
        if o["status"] == "WITH_KARIGAR":
            items[o["item"]] += o["issued_g"]
    results = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else {}
    return {"weekly_issued_g": [{"week": w, "grams": round(g, 1)} for w, g in sorted(weekly.items())],
            "karigars": sorted(per_k, key=lambda r: -r["score"]), "status": status,
            "gold_by_item_g": {k: round(v, 1) for k, v in sorted(items.items(), key=lambda x: -x[1])},
            "evaluation": results}


# ------------------------------------------------------------------ actions
@app.post("/api/message")
def message(m: Message):
    if m.role not in ("jeweller", "karigar"):
        raise HTTPException(400, "role must be jeweller or karigar")
    if not m.text.strip():
        raise HTTPException(400, "empty message")
    with LOCK:
        return ks().handle_message(m.role, m.sender_id, m.text.strip(), today())


@app.post("/api/reply")
def reply(r: Reply):
    with LOCK:
        return ks().handle_reply(r.party, r.pending_id, r.text, today())


@app.post("/api/lang")
def set_lang(body: Lang):
    if body.lang not in LANGS or body.karigar_id not in ks().karigars:
        raise HTTPException(400, "bad language or karigar")
    with LOCK:
        ks().set_lang(body.karigar_id, body.lang)
    return {"ok": True}


@app.post("/api/orders/{oid}/accept-wastage")
def accept_wastage(oid: str):
    if oid not in ks().orders():
        raise HTTPException(404, "unknown order")
    with LOCK:
        return ks().accept_flag(oid, today())


@app.post("/api/refinery/reconcile")
def reconcile(r: Reconcile):
    done = [o for o in ks().orders().values() if o.get("returned_on")]
    return refinery.reconcile(done, r.recovered_pure_g)


@app.get("/api/refinery/expected")
def refinery_expected():
    done = [o for o in ks().orders().values() if o.get("returned_on")]
    return refinery.reconcile(done, 0.0)


@app.post("/api/copilot")
def ask(q: Question):
    return copilot.answer(q.question, ks())


@app.post("/api/daily-check")
def daily_check():
    with LOCK:
        out = ks().daily_check(today(), notify=True)
    BUS.publish("refresh", {})
    return {"new_alerts": out}


@app.post("/api/demo/reset")
def reset():
    with LOCK:
        old = STATE.pop("ks", None)
        if old:
            old.ledger.close()
        if config.DB_PATH != ":memory:":
            for suffix in ("", "-wal", "-shm"):
                try:
                    os.remove(config.DB_PATH + suffix)
                except FileNotFoundError:
                    pass
        _boot()
    BUS.publish("reset", {})
    return {"ok": True}
