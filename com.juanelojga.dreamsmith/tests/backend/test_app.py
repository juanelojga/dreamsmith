"""Workshop queries against an isolated Pana data directory."""

import sqlite3
import tempfile
import unittest
from contextlib import redirect_stderr
from io import StringIO
from pathlib import Path

from app import trick
from pana_trick import Trick
from saves import OPENING, PREFERENCES, QUIET, RESUME, saved_workshop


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

    def test_preferences_before_play_and_in_a_workshop(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            self.assertEqual(
                trick.call("preferences", app_support=data, payload=PREFERENCES), QUIET
            )
            self.assertEqual(
                trick.call("workshop", app_support=data),
                {**OPENING, "settings": QUIET["settings"], "revision": 1},
            )
            saved_workshop(Path(data))
            settings = {**QUIET["settings"], "scale": 125}
            self.assertEqual(
                trick.call("workshop", app_support=data), {**RESUME, "settings": settings}
            )
            current = {**PREFERENCES, "revision": 19, "request_id": "active"}
            self.assertEqual(
                trick.call("preferences", app_support=data, payload=current),
                {**QUIET, "request_id": "active", "revision": 20, "summary": RESUME["summary"]},
            )
            self.assertEqual(
                trick.call("workshop", app_support=data),
                {**RESUME, "revision": 20, "settings": QUIET["settings"]},
            )

    def test_preferences_replay_precedes_revision_and_validation(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            self.assertEqual(
                trick.call("preferences", app_support=data, payload=PREFERENCES), QUIET
            )
            later = {**PREFERENCES, "request_id": "later", "revision": 1, "scale": 150}
            self.assertEqual(
                trick.call("preferences", app_support=data, payload=later)["revision"], 2
            )
            self.assertEqual(
                trick.call("preferences", app_support=data, payload=PREFERENCES), QUIET
            )
            for update, error in (
                ({"request_id": "  "}, "A request ID is required."),
                ({"scale": 77}, "This request was already used for a different action."),
                ({"revision": 2}, "This request was already used for a different action."),
                (
                    {"request_id": "new", "keys": "AAAA"},
                    "The Workshop changed. Review it and try again.",
                ),
            ):
                self.assertEqual(
                    trick.call("preferences", app_support=data, payload={**PREFERENCES, **update}),
                    {"ok": False, "error": error},
                )
            self.assertEqual(
                trick.call("workshop", app_support=data),
                {**OPENING, "revision": 2, "settings": {**QUIET["settings"], "scale": 150}},
            )

    def test_preferences_field_errors_and_conflicts_leave_settings_intact(self) -> None:
        invalid = "Check the volume, text size and shortcut keys."
        with tempfile.TemporaryDirectory() as data:
            for update, error in (
                ({"revision": True}, "revision must be a whole number."),
                ({"music": "0"}, "music must be a whole number."),
                ({"labels": 1}, "labels must be true or false."),
                ({"keys": None}, "keys must be text."),
                ({"music": -1, "keys": "AAAA"}, invalid),
                ({"effects": 101}, invalid),
                ({"scale": 175}, invalid),
                ({"keys": "aSDF"}, invalid),
                ({"keys": "ASD"}, invalid),
                ({"keys": "ASDÉ"}, invalid),
                ({"keys": "ASD1"}, invalid),
                ({"keys": "ASDA"}, "Two actions cannot use the same key."),
            ):
                with self.subTest(update=update):
                    self.assertEqual(
                        trick.call(
                            "preferences", app_support=data, payload={**PREFERENCES, **update}
                        ),
                        {"ok": False, "error": error},
                    )
                    self.assertEqual(trick.call("workshop", app_support=data), OPENING)
            self.assertEqual(
                trick.call("preferences", app_support=data, payload=PREFERENCES), QUIET
            )

    def test_preferences_rollback_in_workshop_and_survive_replacement(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("overview", app_support=data)
            saved_workshop(Path(data))
            request = {**PREFERENCES, "revision": 19}
            with sqlite3.connect(Path(data) / "data.db") as conn:
                conn.execute("""CREATE TRIGGER interrupt BEFORE INSERT ON receipts
                    BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END""")
            with redirect_stderr(StringIO()):
                self.assertEqual(
                    trick.call("preferences", app_support=data, payload=request),
                    {"ok": False, "error": "Something went wrong. Try again."},
                )
            self.assertEqual(trick.call("workshop", app_support=data), RESUME)
            self.assertEqual(trick.call("overview", app_support=data), {"ok": True, "count": 1})
            with conn:
                conn.execute("DROP TRIGGER interrupt")
            result = {**QUIET, "revision": 20, "summary": RESUME["summary"]}
            self.assertEqual(trick.call("preferences", app_support=data, payload=request), result)
            # Simulate a new Workshop pointer until the new_game Event exists.
            with conn:
                conn.executescript("""
                    UPDATE worlds SET status='replaced' WHERE id=2;
                    INSERT INTO worlds VALUES (3,'1',3,'active',1,1,'morning',120,6,0,0);
                    INSERT INTO cycles VALUES (3,1,1,0,'[]','[0,0,0,0,0,0]','locked',0);
                    INSERT INTO town VALUES (3,0,0,0,0,0,'[]','{}','[]','{}');
                    UPDATE profile SET current_run=3, revision=21;
                """)
            conn.close()
            self.assertEqual(trick.call("preferences", app_support=data, payload=request), result)
            current = trick.call("workshop", app_support=data)
            self.assertEqual(current["summary"]["run"], 3)
            self.assertEqual(current["settings"], QUIET["settings"])
            self.assertEqual(current["revision"], 21)
