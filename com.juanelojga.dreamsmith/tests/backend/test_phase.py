"""Phase changes and Workshop guidance across reloads."""

import tempfile
import unittest
from pathlib import Path
from typing import Any

from app import trick
from saves import ACCEPT, FIRST_NIGHT, MEND, START, rowan_morning


class PhaseTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        trick.call("new_game", app_support=self.data, payload=START)

    def phase(self, revision: int, to: str, request: str = "move") -> dict[str, Any]:
        return trick.call(
            "phase",
            app_support=self.data,
            payload={"request_id": request, "revision": revision, "to": to},
        )

    def test_orion_next_step_distinguishes_begin_night_delivery_and_closing(self) -> None:
        trick.call("repair_loom", app_support=self.data, payload=MEND)
        trick.call("decide", app_support=self.data, payload=ACCEPT)
        trick.call(
            "weave",
            app_support=self.data,
            payload={
                "request_id": "woven",
                "revision": 3,
                "order": "1ORI",
                "slots": "MEL,MOO,LAU,OCE,PEA",
            },
        )
        afternoon = trick.call("workshop", app_support=self.data)
        self.assertEqual(afternoon["nextStep"], "Begin night to deliver Orion's dream.")

        self.assertEqual(self.phase(4, "night", "begin"), FIRST_NIGHT)
        night = trick.call("workshop", app_support=self.data)
        self.assertEqual(night["nextStep"], "Deliver Orion's dream.")
        self.assertEqual(night["letters"], afternoon["letters"])
        self.assertEqual(night["summary"], {**afternoon["summary"], "phase": "night"})

        payment = trick.call(
            "deliver",
            app_support=self.data,
            payload={
                "request_id": "pay",
                "revision": 5,
                "order": "1ORI",
            },
        )
        self.assertEqual(payment["payout"], 99)
        self.assertEqual(payment["letter"]["trust"], 8)
        self.assertIsNone(payment["letter"]["reply"])
        self.assertEqual(payment["influenceDelta"], [0, 0, 0, 0, 92, 0])
        delivered = trick.call("workshop", app_support=self.data)
        self.assertEqual(
            self.phase(6, "afternoon")["error"], "You cannot do that in this part of the day."
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), delivered)
        self.assertEqual(delivered["summary"]["gold"], 219)
        self.assertEqual(delivered["influence"], payment["influenceDelta"])
        self.assertEqual(delivered["nextStep"], "Close the ledger for Orion's reply.")

    def test_night_keeps_a_complete_preview_readable_until_crafting_reopens(self) -> None:
        rowan_morning(self.data)
        params = {"order": "2ROW", "slots": "MOO,OCE,ORC,MEL,STA"}
        self.phase(1, "afternoon")
        self.phase(2, "night", "begin")
        night = trick.call("preview", app_support=self.data, params=params)
        self.assertEqual((night["match"], night["payout"]), (88, 138))
        self.assertFalse(night["canWeave"])
        self.assertEqual(night["reason"], "You cannot do that in this part of the day.")

        self.phase(3, "afternoon", "back")
        afternoon = trick.call("preview", app_support=self.data, params=params)
        self.assertTrue(afternoon["canWeave"])
        self.assertIsNone(afternoon["reason"])
        self.assertEqual((afternoon["match"], afternoon["payout"]), (88, 138))

    def test_night_ledger_checkpoint_replays_but_cannot_be_saved_again_in_afternoon(self) -> None:
        rowan_morning(self.data)
        self.phase(1, "afternoon")
        self.phase(2, "night", "begin")
        draft = {
            "scene": "23",
            "selection": "2ROW",
            "order": "2ROW",
            "slots": "MOO,OCE,-,-,-",
            "tree": "",
        }
        ledger = {"request_id": "ledger", "revision": 3, **draft}
        saved = trick.call("save_draft", app_support=self.data, payload=ledger)
        self.assertEqual(saved["draft"], draft)
        night = trick.call("workshop", app_support=self.data)
        self.assertEqual(night["draft"], draft)
        self.assertEqual(night["nextStep"], "Review tonight's ledger.")

        returned = self.phase(night["revision"], "afternoon", "back")
        room = {**draft, "scene": "04"}
        trick.call(
            "save_draft",
            app_support=self.data,
            payload={"request_id": "room", "revision": returned["revision"], **room},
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
