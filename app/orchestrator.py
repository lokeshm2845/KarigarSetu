"""Orchestrator: routes WhatsApp-style messages through the seven agents and the two-party ledger.

Flow:  message -> Intake -> pending entry -> Consent (other party) -> locked in chain
       ISSUE locked  -> Deadline agent
       RETURN locked -> Wastage Guard -> (flag for review) or Settlement draft -> Consent -> locked

Every reply is stored in the recipient's message thread (jeweller "J01" or a karigar id) in the
recipient's language, and every change is published on the event bus for live browser updates.
"""
from __future__ import annotations

from datetime import date, datetime

from . import config
from .agents import consent, deadline, intake, settlement, trust_profile, wastage_guard
from .events import BUS
from .i18n import both
from .ledger import Ledger
from .names import aliases, local_name
from .state import project_orders

BOT = "KS"


def _g(x: float) -> str:
    return f"{x:.3f}"


class KarigarSetu:
    def __init__(self, ledger: Ledger, jeweller: dict, karigars: list[dict], publish: bool = True):
        self.ledger = ledger
        self.jeweller = jeweller
        self.karigars = {k["id"]: k for k in karigars}
        self.name_aliases = aliases([k["name"] for k in karigars])
        self.publish = publish

    # ------------------------------------------------------------------ helpers
    def _emit(self, kind: str, data: dict | None = None) -> None:
        if self.publish:
            BUS.publish(kind, data)

    def lang(self, party_id: str) -> str:
        if party_id == self.jeweller["id"]:
            return "en"
        return self.ledger.get_meta(f"lang:{party_id}") or self.karigars.get(party_id, {}).get("language", "en")

    def set_lang(self, karigar_id: str, lang: str) -> None:
        self.ledger.set_meta(f"lang:{karigar_id}", lang)
        self._emit("refresh", {"thread": karigar_id})

    @property
    def alerts(self) -> list[dict]:
        return self.ledger.alerts(open_only=False)

    def orders(self) -> dict[str, dict]:
        return project_orders(self.ledger.entries())

    def karigar_by_name(self, name: str | None) -> dict | None:
        if not name:
            return None
        for k in self.karigars.values():
            if k["name"].lower() == name.lower():
                return k
        return None

    def _next_order_id(self) -> str:
        nums = [int(oid[1:]) for oid in self.orders() if oid[1:].isdigit()]
        pend = [int(p["payload"]["order_id"][1:]) for p in self.ledger.pending()
                if p["entry_type"] == "ISSUE"]
        used = self.ledger.get_meta("max_order_id", 0)
        return f"A{max(nums + pend + [used]) + 1:03d}"

    def _done_orders(self, karigar_id: str, before: str | None = None, exclude: str | None = None) -> list[dict]:
        out = []
        for o in self.orders().values():
            if o["karigar_id"] != karigar_id or not o.get("returned_on") or o["order_id"] == exclude:
                continue
            if before and o["returned_on"] >= before:
                continue
            out.append(o)
        return sorted(out, key=lambda o: o["returned_on"])

    def history_excess(self, karigar_id: str, before: str | None = None, exclude: str | None = None) -> list[float]:
        return [o["loss_pct"] - o["agreed_wastage_pct"] for o in self._done_orders(karigar_id, before, exclude)]

    def history_speed(self, karigar_id: str, before: str | None = None) -> list[float]:
        ratios = []
        for o in self._done_orders(karigar_id, before):
            days = (date.fromisoformat(o["returned_on"]) - date.fromisoformat(o["issued_on"])).days
            ratios.append(days / config.CATEGORIES[o["item"]]["base_days"])
        return ratios

    def _alert(self, kind: str, order_id: str, message: str, on: str, **extra) -> dict:
        k_id = self.orders().get(order_id, {}).get("karigar_id")
        a = self.ledger.add_alert(kind, order_id, k_id, message, on, **extra)
        self._emit("alert", a)
        return a

    def _party_id(self, party: str, karigar_id: str) -> str:
        return self.jeweller["id"] if party == "jeweller" else karigar_id

    def _send(self, to: str, key: str, kind: str = "text", pending_id: int | None = None, **kw) -> dict:
        """Stores a bot message in `to`'s thread, in their language, and returns it as a reply."""
        lang = self.lang(to)
        text, text_en = both(key, lang, **kw)
        m = self.ledger.add_message(to, BOT, text, text_en, lang, kind, pending_id)
        self._emit("message", {"thread": to, "message": m})
        return {"to": to, "text": text_en, "text_local": text, "kind": kind, "pending_id": pending_id}

    def _send_raw(self, to: str, text: str, kind: str = "text", **extra) -> dict:
        m = self.ledger.add_message(to, BOT, text, text, "en", kind, None, **extra)
        self._emit("message", {"thread": to, "message": m})
        return {"to": to, "text": text, "kind": kind}

    def _what(self, entry_type: str, p: dict, lang: str) -> str:
        from .i18n import t
        if entry_type == "ISSUE":
            return t("issue", lang, name=local_name(p["karigar_name"], lang), g=_g(p["issued_g"]), k=p["karat"], item=p["item"],
                     oid=p["order_id"], due=p["due_date"])
        if entry_type == "RETURN":
            parts = []
            if p.get("piece_g"):
                parts.append(t("piece", lang, g=_g(p["piece_g"])))
            if p.get("scrap_g"):
                parts.append(t("scrap", lang, g=_g(p["scrap_g"])))
            return t("return", lang, oid=p["order_id"], parts=", ".join(parts))
        return t("settlement", lang, oid=p["order_id"], bal=f"{p['gold_balance_g']:+.3f}",
                 lab=f"{p['labour_inr']:,}", net=f"{p['net_payable_inr']:,}")

    def _confirm_request(self, to: str, entry_type: str, payload: dict, pid: int) -> dict:
        lang = self.lang(to)
        from .i18n import t
        text = t("confirm", lang, what=self._what(entry_type, payload, lang))
        text_en = t("confirm", "en", what=self._what(entry_type, payload, "en"))
        m = self.ledger.add_message(to, BOT, text, text_en, lang, "confirm", pid, entry_type=entry_type)
        self._emit("message", {"thread": to, "message": m})
        return {"to": to, "text": text_en, "text_local": text, "kind": "confirm", "pending_id": pid}

    # ----------------------------------------------------------------- messages
    def handle_message(self, role: str, sender_id: str, text: str, today: date, at=None) -> dict:
        """role = 'jeweller' or 'karigar'. Returns the parsed message and the replies sent."""
        lang = self.lang(sender_id)
        self.ledger.add_message(sender_id, sender_id, text, text, lang, "text", at=at or datetime.now())
        self._emit("message", {"thread": sender_id})

        default_k = self.karigars[sender_id]["name"] if role == "karigar" and sender_id in self.karigars else None
        parsed = intake.parse(text, [k["name"] for k in self.karigars.values()], today, default_k, self.name_aliases)
        if parsed["missing"] or parsed["intent"] == "UNKNOWN":
            reply = self._send_raw(sender_id, intake.followup_question(parsed), "followup")
            return {"status": "NEED_INFO", "parsed": parsed, "replies": [reply]}

        if parsed["intent"] == "ISSUE":
            k = self.karigar_by_name(parsed["karigar"])
            cat = config.CATEGORIES[parsed["item"]]
            payload = {
                "order_id": self._next_order_id(),
                "karigar_id": k["id"], "karigar_name": k["name"],
                "item": parsed["item"], "karat": parsed["karat"],
                "issued_g": parsed["weight_g"], "issued_on": today.isoformat(),
                "due_date": parsed["due_date"], "occasion_date": None,
                "agreed_wastage_pct": cat["agreed_wastage_pct"],
                "labour_inr": int(round(parsed["weight_g"] * cat["labour_per_g"], -2)),
            }
            self.ledger.set_meta("max_order_id", int(payload["order_id"][1:]))
            entry_type = "ISSUE"
        else:  # RETURN
            order = self._find_open_order(parsed)
            if order is None:
                reply = self._send_raw(sender_id, "Which order is this return for? Please share the order number, e.g. A001.",
                                       "followup")
                return {"status": "NEED_INFO", "parsed": parsed, "replies": [reply]}
            payload = {"order_id": order["order_id"], "karigar_id": order["karigar_id"],
                       "piece_g": parsed.get("piece_g", 0.0), "scrap_g": parsed.get("scrap_g", 0.0),
                       "date": today.isoformat()}
            entry_type = "RETURN"

        pid = self.ledger.propose(entry_type, payload, role, at or datetime.now())
        other = "karigar" if role == "jeweller" else "jeweller"
        noted = self._send(sender_id, "noted", what=self._what(entry_type, payload, self.lang(sender_id)), other=other)
        req = self._confirm_request(self._party_id(other, payload["karigar_id"]), entry_type, payload, pid)
        self._emit("pending", {"pending_id": pid})
        return {"status": "PENDING_CONFIRMATION", "pending_id": pid, "entry_type": entry_type,
                "payload": payload, "parsed": parsed, "replies": [noted, req]}

    def _find_open_order(self, parsed: dict) -> dict | None:
        orders = self.orders()
        if parsed.get("order_ref") and parsed["order_ref"] in orders:
            return orders[parsed["order_ref"]]
        k = self.karigar_by_name(parsed.get("karigar"))
        if not k:
            return None
        candidates = [o for o in orders.values() if o["karigar_id"] == k["id"] and o["status"] != "SETTLED"
                      and (not parsed.get("item") or o["item"] == parsed["item"])]
        return max(candidates, key=lambda o: o["issued_on"]) if candidates else None

    # -------------------------------------------------------------- confirmations
    def handle_reply(self, party: str, pending_id: int, text: str, today: date, at=None) -> dict:
        p = self.ledger.get_pending(pending_id)
        if p is None or p["status"] != "PENDING":
            return {"status": "NOT_OPEN", "replies": []}
        k_id = p["payload"]["karigar_id"]
        me = self._party_id(party, k_id)
        self.ledger.add_message(me, me, text, text, self.lang(me), "text", at=at or datetime.now())
        verdict = consent.interpret(text)
        if verdict is None:
            return {"status": "UNCLEAR", "replies": [self._send_raw(me, "Please reply OK / Sari / Haan to confirm, or No to reject.")]}
        if verdict is False:
            self.ledger.reject(pending_id, party, text)
            replies = [self._send(self.jeweller["id"], "rejected", party=party), self._send(k_id, "rejected", party=party)]
            self._emit("pending", {"pending_id": pending_id})
            return {"status": "REJECTED", "replies": replies}

        locked = self.ledger.approve(pending_id, party, at or datetime.now())
        self._emit("pending", {"pending_id": pending_id})
        if locked is None:
            return {"status": "WAITING_OTHER_PARTY", "replies": []}
        self._emit("ledger", {"seq": locked["seq"], "entry_type": locked["entry_type"]})
        return self._after_lock(locked, today)

    def _after_lock(self, entry: dict, today: date) -> dict:
        p = entry["payload"]
        k_id = p["karigar_id"]
        seq = f"{entry['seq']:04d}"
        replies = [self._send(self.jeweller["id"], "locked", seq=seq), self._send(k_id, "locked", seq=seq)]
        result = {"status": "LOCKED", "entry": entry, "replies": replies}

        if entry["entry_type"] == "ISSUE":
            o = self.orders()[p["order_id"]]
            d = deadline.assess(o, today, self.history_speed(k_id))
            result["deadline"] = d
            if d["status"] == "AT_RISK":
                self._alert("DEADLINE", o["order_id"], d["message"], today.isoformat())
                replies.append(self._send_raw(self.jeweller["id"], d["message"], "alert"))

        elif entry["entry_type"] == "RETURN":
            result.update(self.review_return(p["order_id"], today))
            replies.extend(result.pop("review_replies"))

        elif entry["entry_type"] == "SETTLEMENT":
            self.ledger.close_alerts(p["order_id"])
            kw = {"net": f"{p['net_payable_inr']:,}", "oid": p["order_id"]}
            replies.append(self._send(k_id, "paid", **kw))
            replies.append(self._send_raw(
                self.jeweller["id"],
                f"Settlement #{p['order_id']} locked. Pay ₹{p['net_payable_inr']:,} to {self.karigars[k_id]['name']} by UPI.", "payment",
                upi_link=p["upi_link"], amount=p["net_payable_inr"]))
        self._emit("refresh", {})
        return result

    def review_return(self, order_id: str, today: date) -> dict:
        o = self.orders()[order_id]
        if not o.get("returned_on"):
            return {"review_replies": [self._send_raw(self.jeweller["id"], "Scrap recorded; waiting for the finished piece.")]}
        check = wastage_guard.check(o, self.history_excess(o["karigar_id"], exclude=order_id))
        out = {"wastage": check}
        kw = {"oid": order_id, "pct": f"{check['loss_pct']:.1f}", "agreed": f"{check['agreed_pct']:.1f}"}
        if check["flag"] and order_id not in self.accepted_flags():
            self._alert("WASTAGE", order_id, check["message"], today.isoformat(), excess_g=check["excess_g"])
            kw["excess"] = f"{check['excess_g']:.2f}"
            out["review_replies"] = [self._send(self.jeweller["id"], "flag", kind="alert", **kw),
                                     self._send(o["karigar_id"], "flag", kind="alert", **kw)]
            return out
        ok = [self._send(self.jeweller["id"], "ok_wastage", **kw), self._send(o["karigar_id"], "ok_wastage", **kw)]
        out.update(self.propose_settlement(order_id, today))
        out["review_replies"] = ok + out.pop("replies")
        return out

    def accepted_flags(self) -> set[str]:
        return set(self.ledger.get_meta("accepted_flags", []))

    def accept_flag(self, order_id: str, today: date) -> dict:
        """Jeweller accepts the excess after review; settlement goes ahead."""
        self.ledger.set_meta("accepted_flags", sorted(self.accepted_flags() | {order_id}))
        self.ledger.close_alerts(order_id, "WASTAGE")
        return self.propose_settlement(order_id, today)

    def propose_settlement(self, order_id: str, today: date) -> dict:
        o = self.orders()[order_id]
        draft = settlement.draft(o, self.karigars[o["karigar_id"]], today.isoformat())
        pid = self.ledger.propose("SETTLEMENT", draft, "agent", datetime.now())
        replies = [self._confirm_request(self.jeweller["id"], "SETTLEMENT", draft, pid),
                   self._confirm_request(o["karigar_id"], "SETTLEMENT", draft, pid)]
        self._emit("pending", {"pending_id": pid})
        return {"settlement_pending_id": pid, "settlement": draft, "replies": replies}

    # -------------------------------------------------------------- daily checks
    def daily_check(self, today: date, notify: bool = False) -> list[dict]:
        out = []
        open_deadline = {a["order_id"] for a in self.ledger.alerts() if a["kind"] == "DEADLINE"}
        for o in self.orders().values():
            if o["status"] != "WITH_KARIGAR" or o["order_id"] in open_deadline:
                continue
            d = deadline.assess(o, today, self.history_speed(o["karigar_id"], before=today.isoformat()))
            if d["status"] in ("AT_RISK", "OVERDUE"):
                out.append(self._alert("DEADLINE", o["order_id"], d["message"], today.isoformat()))
                if notify:
                    self._send(o["karigar_id"], "deadline", kind="alert", oid=o["order_id"], item=o["item"],
                               due=o["due_date"], pred=d["predicted_finish"])
        return out

    def trust(self, karigar_id: str) -> dict:
        k = self.karigars[karigar_id]
        return trust_profile.build(k, [o for o in self.orders().values() if o["karigar_id"] == karigar_id])
