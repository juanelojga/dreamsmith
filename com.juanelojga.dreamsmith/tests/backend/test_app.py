"""Workshop queries against an isolated Pana data directory."""

import sqlite3
import tempfile
import unittest
from pathlib import Path

from app import trick
from pana_trick import Trick
from saves import OPENING, RESUME, WEAVE, saved_receipt, saved_workshop


class WorkshopTest(unittest.TestCase):
    def test_reopen_before_play(self) -> None:
        for count in (0, 2):
            with self.subTest(count=count), tempfile.TemporaryDirectory() as data:
                if count:
                    legacy = Trick(
                        ["CREATE TABLE dreams(id INTEGER PRIMARY KEY)"],
                        env={"TRICK_APP_SUPPORT": data},
                    )
                    with legacy.db() as conn:
                        conn.execute("INSERT INTO dreams VALUES (5), (9)")
                for _ in range(2):
                    self.assertEqual(trick.call("workshop", app_support=data), OPENING)
                    self.assertEqual(
                        trick.call("overview", app_support=data), {"ok": True, "count": count}
                    )

    def test_resume_only_current_workshop(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("overview", app_support=data)
            saved_workshop(Path(data))
            for _ in range(2):
                self.assertEqual(trick.call("workshop", app_support=data), RESUME)
                self.assertEqual(trick.call("overview", app_support=data), {"ok": True, "count": 1})

    def test_unreadable_checkpoint_never_looks_empty(self) -> None:
        for scene, slots, tree in (
            ("17", "MEL,XYZ,LAU,-,-", ""),
            ("36", "", ""),
            ("15", "", ""),
            ("26", "", "MOO,-,-"),
            ("26", "", "MOO,BUD,IDE,Unknown,-,-,-,-,-,-,-"),
        ):
            with self.subTest(scene=scene, tree=tree), tempfile.TemporaryDirectory() as data:
                trick.call("overview", app_support=data)
                saved_workshop(Path(data))
                with sqlite3.connect(Path(data) / "data.db") as conn:
                    conn.execute("UPDATE drafts SET scene=?, slots=?, tree=?", (scene, slots, tree))
                conn.close()
                for _ in range(2):
                    self.assertEqual(
                        trick.call("workshop", app_support=data),
                        {"ok": False, "error": "Something went wrong. Try again."},
                    )

    def test_stale_selection_returns_to_room_with_draft_intact(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("overview", app_support=data)
            saved_workshop(Path(data))
            with sqlite3.connect(Path(data) / "data.db") as conn:
                # Recipe 1 belongs to the retired run.
                conn.execute("UPDATE drafts SET selection='1'")
            conn.close()
            expected = {**RESUME, "draft": {**RESUME["draft"], "scene": "04", "selection": ""}}
            self.assertEqual(trick.call("workshop", app_support=data), expected)


class ReceiptTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name)
        trick.call("overview", app_support=self.data)
        saved_workshop(self.data)

    def test_original_reply_is_separate_from_current_workshop(self) -> None:
        saved_receipt(self.data, "weave", WEAVE)
        for _ in range(2):
            self.assertEqual(
                trick.call("receipt", app_support=self.data, params={"request_id": "Weave-7"}),
                {"ok": True, "revision": 19, "found": True, "event": "weave", "result": WEAVE},
            )
            self.assertEqual(
                trick.call("receipt", app_support=self.data, params={"request_id": "weave-7"}),
                {"ok": True, "revision": 19, "found": False, "event": None, "result": None},
            )
            self.assertEqual(trick.call("workshop", app_support=self.data), RESUME)
            self.assertEqual(
                trick.call("overview", app_support=self.data), {"ok": True, "count": 1}
            )

    def test_only_owner_can_recover_story_decisions_and_town_pause(self) -> None:
        for event, fields in (
            ("story_settings", {"enabled": True}),
            ("story_choice", {"applied": True}),
            ("offer_story", {"storyId": 8, "order": "2ROW"}),
            ("quest", {"storyId": 8, "questState": "follow"}),
            ("pause_town", {"paused": True, "nextDue": None, "summary": RESUME["summary"]}),
            ("invite_story", {"reserved": True, "order": "2ROW", "summary": RESUME["summary"]}),
        ):
            with self.subTest(event=event):
                ack = {"ok": True, "request_id": event, "revision": 16, **fields}
                # Even if a writer includes private content, never replay it.
                extra = {} if "summary" in fields else {"value": "private", "letter": "private"}
                saved_receipt(self.data, event, {**ack, **extra})
                for role in ("guest", "", "owner"):
                    reply = trick.call(
                        "receipt",
                        app_support=self.data,
                        params={"request_id": event},
                        env={"TRICK_CALLER_ROLE": role},
                    )
                    if role == "owner":
                        self.assertEqual(
                            reply,
                            {
                                "ok": True,
                                "revision": 19,
                                "found": True,
                                "event": event,
                                "result": ack,
                            },
                        )
                    else:
                        self.assertEqual(
                            reply,
                            {"ok": False, "error": "Only the Workshop owner can use this feature."},
                        )
