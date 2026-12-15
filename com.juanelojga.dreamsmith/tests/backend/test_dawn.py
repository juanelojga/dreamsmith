"""The first independent morning and the letters that cross a deadline (#21)."""

import sqlite3
import tempfile
import unittest
from contextlib import closing, redirect_stderr
from io import StringIO
from pathlib import Path
from typing import Any
from unittest.mock import patch

from app import trick
from saves import ACCEPT, MEND, ROUTES, START, WEAVE, interrupt_receipt

ORION_REPLY = "“I counted a new star.” Light the telescope."
DAY_TWO = {"2ORI", "2CLK", "2CAR", "2ROW", "2ELA", "2MER", "2KEE", "2DRE"}


class DawnTest(unittest.TestCase):
    def setUp(self) -> None:
        self.enterContext(patch("app.time.time", return_value=1_800_000_000))
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)

    def accept_lesson(self) -> None:
        for event, payload in (("new_game", START), ("repair_loom", MEND), ("decide", ACCEPT)):
            self.assertTrue(trick.call(event, app_support=self.data, payload=payload)["ok"])

    def weave_lesson(self) -> None:
        self.accept_lesson()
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

    def first_dawn(self) -> None:
        self.weave_lesson()
        self.event("phase", "night-one", to="night")
        self.event("deliver", "stars", order="1ORI")
        self.event("end_day", "first-dawn", accept_late=False)

    def test_reopen_after_the_lesson_keeps_the_reply_separate_from_all_eight_offers(self) -> None:
        self.first_dawn()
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
        self.first_dawn()
        self.assertEqual(self.query("overview")["count"], 3)
        morning = self.query("workshop")
        resolved = [row for row in morning["letters"] if row["status"] == "resolved"]
        self.assertEqual([(row["id"], row["dream"]) for row in resolved], [("1ORI", 7)])
        self.assertEqual(self.query("commission", order="1ORI")["dream"], WEAVE["dream"])
        self.assertEqual(self.query("book", entry="0")["entries"], [])

    def test_town_priority_and_rotation_are_frozen_for_each_morning(self) -> None:
        self.first_dawn()
        self.event("phase", "afternoon", to="afternoon")
        self.event("phase", "night", to="night")
        # A town change, a trip and an archive whose last day is the one being settled.
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                INSERT INTO town_news VALUES (1,1,'guide',1,'note','KEE','visit','play');
                UPDATE town SET sequence=1;
                INSERT INTO ledger_lines(run,day,kind,source,gold_delta,ap_delta,stock_delta,detail)
                VALUES (1,2,'Gather','sea',0,0,'[]','{}');
                INSERT INTO years VALUES (1,1,1,'Discovery','Growth','{"ledger":[{"day":2}]}',1);
            """)

        def highlights() -> list[str]:
            return [
                row["visitor"]
                for row in self.query("workshop")["letters"]
                if row.get("highlighted")
            ]

        self.event("end_day", "morning", accept_late=False)
        self.assertEqual(highlights(), ["KEE", "CAR", "MER", "ORI"])
        # A later story cannot change the selected letters in an open turn.
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                INSERT INTO town_news VALUES (1,2,'sketch',1,'note','ELA','visit','ambient');
                UPDATE town SET sequence=2;
            """)
        self.assertEqual(highlights(), ["KEE", "CAR", "MER", "ORI"])
        self.event("phase", "again", to="afternoon")
        self.event("phase", "tonight", to="night")
        self.event("end_day", "tomorrow", accept_late=False)
        self.assertEqual(highlights(), ["ELA", "DRE", "ORI", "ROW"])

    def test_a_lower_scoring_lesson_still_opens_the_town(self) -> None:
        self.accept_lesson()
        weave = self.event("weave", "lesson", order="1ORI", slots="LAU,OCE,MEL,MEL,OCE")
        self.assertEqual(weave["dream"]["match"], 54)
        self.event("phase", "night", to="night")
        paid = self.event("deliver", "paid", order="1ORI")
        self.assertEqual((paid["payout"], paid["changes"]["trust"]), (73, 0))
        dawn = self.event("end_day", "morning", accept_late=False)
        self.assertEqual(dawn["balance"], 193)
        self.assertEqual(dawn["changes"]["discoveries"], ["C01"])
        self.assertEqual(dawn["replies"][0]["text"], "“I slept through dawn.” Open the shutters.")
        self.assertEqual(sum(letter["status"] == "available" for letter in dawn["letters"]), 8)
        self.assertIn("map", self.query("workshop")["unlocks"])

    def test_a_second_orion_reply_keeps_his_first_reply_and_earns_no_second_discovery(self) -> None:
        self.first_dawn()
        self.event("decide", "again", order="2ORI", choice="accept")
        weave = self.event("weave", "another", order="2ORI", slots="BUD,LAU,OCE,PEA,BUD")
        self.assertEqual(weave["dream"]["match"], 75)
        self.event("phase", "night", to="night")
        self.event("deliver", "stars-again", order="2ORI")
        dawn = self.event("end_day", "morning", accept_late=False)
        self.assertEqual(dawn["changes"]["discoveries"], [])
        self.assertNotEqual(dawn["replies"][0]["text"], ORION_REPLY)
        self.assertEqual(self.query("commission", order="1ORI")["letter"]["reply"], ORION_REPLY)
        self.assertEqual(
            self.query("commission", order="2ORI")["letter"]["reply"], dawn["replies"][0]["text"]
        )
        self.assertIn("market", self.query("workshop")["unlocks"])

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
        self.first_dawn()
        self.prepare_unfinished_letters()
        self.event("phase", "night-two", to="night")
        self.event("end_day", "carry", accept_late=True)
        self.event("phase", "afternoon-three", to="afternoon")
        self.event("phase", "night-three", to="night")
        self.event("end_day", "carry-again", accept_late=False)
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

    def test_a_closed_loom_draft_does_not_offer_to_resume_empty_work_at_dawn(self) -> None:
        self.accept_lesson()
        self.event(
            "save_draft",
            "midway",
            scene="17",
            selection="LAU",
            order="1ORI",
            slots="MEL,MOO,LAU,-,-",
            tree="",
        )
        self.event("weave", "lesson", order="1ORI", slots=WEAVE["dream"]["slots"])
        self.event("phase", "night", to="night")
        self.event("deliver", "paid", order="1ORI")
        self.event("end_day", "close", accept_late=False)
        self.assertEqual(
            self.query("workshop")["draft"],
            {"scene": "04", "selection": "", "order": None, "slots": "", "tree": ""},
        )

    def test_night_actions_are_atomic_and_replay_before_checking_revision(self) -> None:
        self.weave_lesson()
        self.event("phase", "night", to="night")

        def state() -> list[dict[str, Any]]:
            return [
                self.query("workshop"),
                self.query("supplies"),
                self.query("overview"),
                self.query("ledger", day="1"),
            ]

        for name, fields in (("deliver", {"order": "1ORI"}), ("end_day", {"accept_late": False})):
            with self.subTest(name=name):
                before = state()
                intent = {"request_id": name, "revision": before[0]["revision"], **fields}
                with interrupt_receipt(self.data), redirect_stderr(StringIO()):
                    failed = trick.call(name, app_support=self.data, payload=intent)
                self.assertEqual(failed, {"ok": False, "error": "Something went wrong. Try again."})
                self.assertFalse(self.query("receipt", request_id=name)["found"])
                self.assertEqual(state(), before)
                result = trick.call(name, app_support=self.data, payload=intent)
                self.assertTrue(result["ok"], result)
                after = state()
                self.assertEqual(trick.call(name, app_support=self.data, payload=intent), result)
                stale = {**intent, "request_id": f"stale-{name}"}
                self.assertEqual(
                    trick.call(name, app_support=self.data, payload=stale),
                    {"ok": False, "error": "The Workshop changed. Review it and try again."},
                )
                self.assertEqual(state(), after)

    def test_first_close_requires_delivery_then_returns_the_ranked_morning_once(self) -> None:
        self.weave_lesson()
        self.event("phase", "begin", to="night")
        attempt = {"request_id": "too-early", "revision": 5, "accept_late": True}
        self.assertEqual(
            trick.call("end_day", app_support=self.data, payload=attempt),
            {"ok": False, "error": "Finish Orion's lesson first."},
        )
        self.event("deliver", "paid", order="1ORI")
        result = self.event("end_day", "close", accept_late=False)
        self.assertEqual(
            result["summary"],
            {**WEAVE["summary"], "day": 2, "phase": "morning", "ap": 6, "gold": 219},
        )
        self.assertEqual(
            result["changes"], {"gold": 0, "ap": 1, "discoveries": ["C01"], "stock": [], "trust": 0}
        )
        self.assertEqual(result["replies"], [{"visitor": "ORI", "text": ORION_REPLY}])
        morning = self.query("workshop")
        self.assertEqual(morning["draft"]["scene"], "04")
        self.assertEqual(result["letters"], morning["letters"])
        self.assertEqual(
            [row["id"] for row in morning["letters"][:4]], ["2ROW", "2ORI", "2CLK", "2ELA"]
        )
        self.assertEqual(self.query("receipt", request_id="close")["result"], result)

    def test_late_review_applies_once_and_expires_only_unaccepted_offers(self) -> None:
        self.first_dawn()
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
        resumed = self.query("workshop")["letters"]
        self.assertEqual(
            [(letter["id"], letter["replyOrder"]) for letter in resumed if "replyOrder" in letter],
            [("2ROW", 1)],
        )
        self.assertEqual(
            self.query("commission", order="2ROW")["letter"]["reply"],
            "“There was land beyond the edge.” Add an island chart and red sail.",
        )
