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

    def test_unknown_jar_in_saved_slots_cannot_be_shown_as_an_empty_socket(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("overview", app_support=data)
            saved_workshop(Path(data))
            with sqlite3.connect(Path(data) / "data.db") as conn:
                conn.execute("UPDATE drafts SET slots='MEL,XYZ,LAU,-,-'")
            conn.close()
            for _ in range(2):
                self.assertEqual(
                    trick.call("workshop", app_support=data),
                    {"ok": False, "error": "Something went wrong. Try again."},
                )
