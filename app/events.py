"""Tiny in-process event bus. Pushes live updates to browsers over Server-Sent Events, and keeps
a short numbered log so serverless deployments (Vercel) can poll for the same events instead."""
from __future__ import annotations

import asyncio
import json
import threading
from collections import deque
from datetime import datetime


class EventBus:
    def __init__(self) -> None:
        self._subs: list[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = []
        self._lock = threading.Lock()
        self.seq = 0
        self._log: deque[tuple[int, str]] = deque(maxlen=300)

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
            self.seq += 1
            self._log.append((self.seq, event))
            subs = list(self._subs)
        for loop, q in subs:
            try:
                loop.call_soon_threadsafe(self._put, q, event)
            except RuntimeError:  # loop closed
                self.unsubscribe(q)

    def since(self, after: int) -> tuple[int, list[str], bool]:
        """Events published after `after`. The flag is True when the client is out of step with
        this process (e.g. a fresh serverless instance) and should simply reload its data."""
        with self._lock:
            seq, log = self.seq, list(self._log)
        if after < 0 or after > seq or (log and after < log[0][0] - 1):
            return seq, [], after >= 0
        return seq, [e for n, e in log if n > after], False

    @staticmethod
    def _put(q: asyncio.Queue, event: str) -> None:
        if q.full():
            try:
                q.get_nowait()
            except asyncio.QueueEmpty:
                pass
        q.put_nowait(event)


BUS = EventBus()
