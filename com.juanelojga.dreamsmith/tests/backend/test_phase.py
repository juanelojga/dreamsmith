"""Public Workshop behavior in saved phases that Events cannot yet reach."""

import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from app import trick
from saves import ACCEPT, MEND, START, rowan_morning


class PhaseTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        trick.call("new_game", app_support=self.data, payload=START)

    def seed(self, script: str) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript(script)

    def test_orion_next_step_distinguishes_begin_night_delivery_and_closing(self) -> None:
        trick.call("repair_loom", app_support=self.data, payload=MEND)
        trick.call("decide", app_support=self.data, payload=ACCEPT)
        self.seed("""
            UPDATE worlds SET phase='afternoon', ap=5;
            UPDATE commissions SET status='crafted' WHERE id='1ORI';
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,OCE,PEA',0);
            INSERT INTO dreams VALUES (7,1,'1ORI',1,'[99,45,52,35,27,10,100]',92,1);
        """)
        afternoon = trick.call("workshop", app_support=self.data)
        self.assertEqual(afternoon["nextStep"], "Begin night to deliver Orion's dream.")

        self.seed("UPDATE worlds SET phase='night';")
        night = trick.call("workshop", app_support=self.data)
        self.assertEqual(night["nextStep"], "Deliver Orion's dream.")
        self.assertEqual(night["letters"], afternoon["letters"])
        self.assertEqual(night["summary"], {**afternoon["summary"], "phase": "night"})

        self.seed("""
            UPDATE commissions SET status='delivered', delivered_day=1, payout=99 WHERE id='1ORI';
            UPDATE worlds SET gold=219;
        """)
        delivered = trick.call("workshop", app_support=self.data)
        self.assertEqual(delivered["nextStep"], "Close the ledger for Orion's reply.")

    def test_night_keeps_a_complete_preview_readable_until_crafting_reopens(self) -> None:
        rowan_morning(self.data)
        params = {"order": "2ROW", "slots": "MOO,OCE,ORC,MEL,STA"}
        self.seed("UPDATE worlds SET phase='night';")
        night = trick.call("preview", app_support=self.data, params=params)
        self.assertEqual((night["match"], night["payout"]), (88, 138))
        self.assertFalse(night["canWeave"])
        self.assertEqual(night["reason"], "You cannot do that in this part of the day.")

        self.seed("UPDATE worlds SET phase='afternoon';")
        afternoon = trick.call("preview", app_support=self.data, params=params)
        self.assertTrue(afternoon["canWeave"])
        self.assertIsNone(afternoon["reason"])
        self.assertEqual((afternoon["match"], afternoon["payout"]), (88, 138))

    def test_night_ledger_checkpoint_replays_but_cannot_be_saved_again_in_afternoon(self) -> None:
        rowan_morning(self.data)
        self.seed("UPDATE worlds SET phase='night';")
        draft = {
            "scene": "23",
            "selection": "2ROW",
            "order": "2ROW",
            "slots": "MOO,OCE,-,-,-",
            "tree": "",
        }
        ledger = {"request_id": "ledger", "revision": 1, **draft}
        saved = trick.call("save_draft", app_support=self.data, payload=ledger)
        self.assertEqual(saved["draft"], draft)
        night = trick.call("workshop", app_support=self.data)
        self.assertEqual(night["draft"], draft)
        self.assertEqual(night["nextStep"], "Review tonight's ledger.")

        self.seed("UPDATE worlds SET phase='afternoon';")
        room = {**draft, "scene": "04"}
        trick.call(
            "save_draft",
            app_support=self.data,
            payload={"request_id": "room", "revision": night["revision"], **room},
        )
        current = trick.call("workshop", app_support=self.data)
        self.assertEqual(current["draft"], room)
        self.assertEqual(trick.call("save_draft", app_support=self.data, payload=ledger), saved)
        cases = [
            ({"selection": ""}, "This request was already used for a different action."),
            ({"request_id": "stale"}, "The Workshop changed. Review it and try again."),
            (
                {"request_id": "early", "revision": current["revision"]},
                "Choose an available scene and selection.",
            ),
        ]
        for changes, message in cases:
            with self.subTest(changes=changes):
                self.assertEqual(
                    trick.call("save_draft", app_support=self.data, payload={**ledger, **changes}),
                    {"ok": False, "error": message},
                )
        self.assertEqual(trick.call("workshop", app_support=self.data), current)
