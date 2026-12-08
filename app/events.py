"""Tiny in-process event bus that pushes live updates to browsers over Server-Sent Events."""
from __future__ import annotations

import asyncio
import json
import threading
from datetime import datetime


class EventBus:
    def __init__(self) -> None:
        self._subs: list[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = []
        self._lock = threading.Lock()

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=200)
        with self._lock:
            self._subs.append((asyncio.get_running_loop(), q))
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        with self._lock:
            self._subs = [(lp, s) for lp, s in self._subs if s is not q]

    def publish(self, kind: str, data: dict | None = None) -> None:
        event = json.dumps({"kind": kind, "data": data or {}, "at": datetime.now().isoformat(timespec="seconds")},
                           ensure_ascii=False, default=str)
        with self._lock:
            subs = list(self._subs)
        for loop, q in subs:
            try:
                loop.call_soon_threadsafe(self._put, q, event)
            except RuntimeError:  # loop closed
                self.unsubscribe(q)

    @staticmethod
    def _put(q: asyncio.Queue, event: str) -> None:
        if q.full():
            try:
                q.get_nowait()
            except asyncio.QueueEmpty:
                pass
        q.put_nowait(event)


BUS = EventBus()
