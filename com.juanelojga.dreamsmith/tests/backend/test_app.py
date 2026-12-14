"""Workshop queries against an isolated Pana data directory."""

import sqlite3
import tempfile
import unittest
from pathlib import Path

from app import trick
from pana_trick import Trick
from saves import OPENING, RESUME, saved_workshop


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
