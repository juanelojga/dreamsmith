"""The first independent morning and the letters that cross a deadline (#21)."""

import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from typing import Any

from app import trick
from saves import ACCEPT, MEND, ROUTES, START, WEAVE

EVENTS = json.loads((Path(__file__).parents[2] / "manifest.json").read_text())["events"]
ORION_REPLY = "“I counted a new star.” Light the telescope."
DAY_TWO = {"2ORI", "2CLK", "2CAR", "2ROW", "2ELA", "2MER", "2KEE", "2DRE"}


class DawnTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)

    def weave_lesson(self) -> None:
        for event, payload in (("new_game", START), ("repair_loom", MEND), ("decide", ACCEPT)):
            self.assertTrue(trick.call(event, app_support=self.data, payload=payload)["ok"])
        self.event("weave", "lesson", order="1ORI", slots=WEAVE["dream"]["slots"])

    def query(self, name: str, **params: str) -> dict[str, Any]:
        return trick.call(name, app_support=self.data, params=params)

    def event(self, name: str, request_id: str, **fields: object) -> dict[str, Any]:
        revision = self.query("workshop")["revision"]
        payload = {"request_id": request_id, "revision": revision, **fields}
        result = trick.call(name, app_support=self.data, payload=payload)
        self.assertTrue(result["ok"], result)
        self.assertEqual(result["revision"], revision + 1)
        return result

    def load_first_dawn(self) -> None:
        """A saved morning after delivery and settlement, still unavailable through Events."""
        with closing(sqlite3.connect(self.data / "data.db")) as conn, conn:
            conn.executescript("""
                PRAGMA foreign_keys = ON;
                UPDATE profile SET revision=7;
                UPDATE worlds SET day=2,phase='morning',gold=219,ap=6;
                UPDATE days SET closed=1,closing=219,overhead=0,waived=5;
                INSERT INTO days VALUES (1,2,219,0,NULL,NULL,NULL,0);
                UPDATE cycles SET deliveries=1,influence='[0,0,0,0,92,0]';
                UPDATE drafts SET scene='04';
                UPDATE visitors SET trust=8 WHERE visitor='ORI';
                INSERT INTO discoveries VALUES (1,'C01',1,'1ORI');
                INSERT INTO commissions(run,id,visitor,due_day,status,late)
                    SELECT run,'2'||visitor,visitor,2,'available',0 FROM visitors;
            """)
            conn.execute(
                """UPDATE commissions SET status='resolved',delivered_day=1,payout=99,reply=?
                   WHERE id='1ORI'""",
                (ORION_REPLY,),
            )

    def test_reopen_after_the_lesson_keeps_the_reply_separate_from_all_eight_offers(self) -> None:
        self.weave_lesson()
        self.load_first_dawn()
        morning = self.query("workshop")
        self.assertEqual(
            morning["summary"],
            {**WEAVE["summary"], "day": 2, "phase": "morning", "ap": 6, "gold": 219},
        )
        self.assertEqual(morning["influence"], [0, 0, 0, 0, 92, 0])
        self.assertEqual(morning["unlocks"], ["loom", "correspondence", "map", "stall", "journal"])
        self.assertEqual(self.query("supplies")["routes"], ROUTES)
        self.assertEqual(self.query("overview")["count"], 1)
        offers = [row["id"] for row in morning["letters"] if row["status"] == "available"]
        self.assertCountEqual(offers, DAY_TWO)
        for order in sorted(DAY_TWO):
            with self.subTest(order=order):
                offer = self.query("commission", order=order)
                self.assertTrue(offer["canAccept"])
                self.assertEqual(offer["letter"]["dueDay"], 2)
                self.assertIsNone(offer["letter"]["reply"])
        self.assertEqual(self.query("workshop"), morning)
        repeat = self.event("decide", "again", order="2ORI", choice="accept")
        self.assertEqual(repeat["placesLeft"], 2)
        self.assertEqual(repeat["letter"]["trust"], 8)
        self.assertIsNone(repeat["letter"]["dream"])
        original = self.query("commission", order="1ORI")
        self.assertEqual(original["letter"]["reply"], ORION_REPLY)
        self.assertEqual(original["letter"]["payout"], 99)
        self.assertEqual(original["dream"]["match"], 92)

    def test_a_migrated_workshop_keeps_legacy_dreams_out_of_the_first_reply(self) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                CREATE TABLE dreams(id INTEGER PRIMARY KEY);
                INSERT INTO dreams VALUES (3),(6);
                PRAGMA user_version=1;
            """)
        self.weave_lesson()
        self.load_first_dawn()
        self.assertEqual(self.query("overview")["count"], 3)
        morning = self.query("workshop")
        resolved = [row for row in morning["letters"] if row["status"] == "resolved"]
        self.assertEqual([(row["id"], row["dream"]) for row in resolved], [("1ORI", 7)])
        self.assertEqual(self.query("commission", order="1ORI")["dream"], WEAVE["dream"])
        self.assertEqual(self.query("book", entry="0")["entries"], [])

    def prepare_unfinished_letters(self) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("INSERT INTO stock VALUES (1,'ORC',1),(1,'STA',1);")
        self.event("decide", "rowan", order="2ROW", choice="accept")
        self.event("decide", "elara", order="2ELA", choice="accept")
        self.event("decide", "decline", order="2ORI", choice="decline")
        self.event(
            "save_draft",
            "bloom",
            scene="17",
            selection="BUD",
            order="2ELA",
            slots="BUD,-,-,-,-",
            tree="",
        )
        self.event("weave", "island", order="2ROW", slots="MOO,OCE,ORC,MEL,STA")
        self.assertEqual(self.query("commission", order="2ROW")["projectedPayout"], 138)

    def test_carried_dream_and_draft_share_the_counter_with_one_new_acceptance(self) -> None:
        self.weave_lesson()
        self.load_first_dawn()
        self.prepare_unfinished_letters()
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                PRAGMA foreign_keys = ON;
                UPDATE worlds SET day=4,phase='morning',gold=214,ap=6;
                UPDATE days SET closed=1,closing=219,overhead=0,waived=5 WHERE day=2;
                INSERT INTO days VALUES (1,3,219,1,214,5,0,0),(1,4,214,0,NULL,NULL,NULL,0);
                UPDATE commissions SET late=1 WHERE id IN ('2ROW','2ELA');
                UPDATE commissions SET status='expired' WHERE status='available';
                INSERT INTO commissions(run,id,visitor,due_day,status,late)
                    SELECT run,'4'||visitor,visitor,4,'available',0 FROM visitors
                    WHERE visitor NOT IN ('ROW','ELA');
            """)
        rowan = self.query("commission", order="2ROW")
        self.assertEqual(rowan["projectedPayout"], 124)
        self.assertEqual(rowan["dream"]["day"], 2)
        self.assertEqual(rowan["dream"]["match"], 88)
        preview = self.query("preview", order="2ROW", slots=rowan["dream"]["slots"])
        self.assertEqual(preview["payout"], 124)
        self.assertEqual(self.query("workshop")["draft"]["order"], "2ELA")
        # Finish comparing Elara's accepted order without spending the missing jars.
        elara = self.query("preview", order="2ELA", slots="MOO,OCE,ORC,MEL,STA")
        self.assertEqual((elara["match"], elara["payout"]), (85, 122))
        accepted = self.event("decide", "new", order="4ORI", choice="accept")
        self.assertEqual(accepted["placesLeft"], 0)
        self.assertFalse(self.query("commission", order="4CAR")["canAccept"])
        rejected = trick.call(
            "decide",
            app_support=self.data,
            payload={
                "request_id": "fourth",
                "revision": accepted["revision"],
                "order": "4CAR",
                "choice": "accept",
            },
        )
        self.assertEqual(rejected, {"ok": False, "error": "All three places are taken."})

    @unittest.skipUnless("end_day" in EVENTS, "Requires the A14 Event (#21)")
    def test_late_review_applies_once_and_expires_only_unaccepted_offers(self) -> None:
        self.weave_lesson()
        self.event("phase", "night-one", to="night")
        self.event("deliver", "stars", order="1ORI")
        self.event("end_day", "first-dawn", accept_late=False)
        self.prepare_unfinished_letters()
        self.event("phase", "night-two", to="night")
        before = self.query("workshop")
        ledger = self.query("ledger", day="2")
        attempt = {"request_id": "stop", "revision": before["revision"], "accept_late": False}
        self.assertEqual(
            trick.call("end_day", app_support=self.data, payload=attempt),
            {"ok": False, "error": "Review the late fees before ending the day."},
        )
        self.assertEqual(self.query("workshop"), before)
        self.assertEqual(self.query("ledger", day="2"), ledger)
        self.assertFalse(self.query("receipt", request_id="stop")["found"])

        closed = self.event("end_day", "carry", accept_late=True)
        self.assertEqual((closed["closedDay"], closed["balance"], closed["replies"]), (2, 219, []))
        morning = self.query("workshop")
        letters = {row["id"]: row for row in morning["letters"]}
        self.assertEqual(
            set(letters),
            {
                "1ORI",
                "2ROW",
                "2ELA",
                "3CAR",
                "3CLK",
                "3DRE",
                "3KEE",
                "3MER",
                "3ORI",
            },
        )
        for order, status in (("2ROW", "crafted"), ("2ELA", "accepted")):
            self.assertEqual(letters[order]["status"], status)
            self.assertEqual(letters[order]["dueDay"], 2)
            self.assertTrue(letters[order]["late"])
        self.assertEqual(morning["draft"]["slots"], "BUD,-,-,-,-")
        self.assertEqual(morning["draft"]["order"], "2ELA")
        self.assertEqual(self.query("commission", order="2ROW")["projectedPayout"], 124)

        self.event("phase", "afternoon-three", to="afternoon")
        self.event("phase", "night-three", to="night")
        self.assertEqual(self.query("ledger", day="3")["warnings"], [])
        closed = self.event("end_day", "carry-again", accept_late=False)
        self.assertEqual((closed["closedDay"], closed["balance"]), (3, 214))
        self.event("phase", "afternoon-four", to="afternoon")
        self.event("phase", "night-four", to="night")
        delivered = self.event("deliver", "harbor", order="2ROW")
        self.assertEqual(delivered["payout"], 124)
        self.assertEqual(delivered["summary"]["gold"], 338)
        closed = self.event("end_day", "resolve", accept_late=False)
        self.assertEqual(closed["changes"]["discoveries"], ["C04"])
        self.assertEqual(closed["balance"], 333)
        self.assertEqual(
            self.query("commission", order="2ROW")["letter"]["reply"],
            "“There was land beyond the edge.” Add an island chart and red sail.",
        )
