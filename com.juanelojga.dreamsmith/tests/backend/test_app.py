"""Workshop queries against an isolated Pana data directory."""

import json
import sqlite3
import tempfile
import unittest
from contextlib import closing, redirect_stderr
from io import StringIO
from pathlib import Path
from typing import Any

from app import read_ledger, trick
from pana_trick import Trick
from saves import (
    ACCEPT,
    ACCEPTED,
    ASK,
    ASKED,
    BOOK,
    FIRST,
    MEND,
    MENDED,
    OPENING,
    ORION,
    PREFERENCES,
    QUIET,
    RESUME,
    START,
    WEAVE,
    independent_dawn,
    interrupt_receipt,
    rowan_morning,
    saved_book,
    saved_receipt,
    saved_workshop,
)


class WeaveTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)

    def weave(self, **fields: object) -> dict[str, Any]:
        return trick.call(
            "weave",
            app_support=self.data,
            payload={
                "request_id": "woven",
                "revision": 1,
                "order": "2ROW",
                "slots": "MOO,ORC,DUS,IDE,LAU",
                **fields,
            },
        )

    def morning(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        rowan_morning(self.data)
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript("DROP TRIGGER no_discovery;")

    def test_shared_and_weave_errors_in_order(self) -> None:
        def reject(message: str, **fields: object) -> None:
            before = trick.call("workshop", app_support=self.data)
            self.assertEqual(self.weave(**fields), {"ok": False, "error": message})
            self.assertEqual(trick.call("workshop", app_support=self.data), before)
            self.assertEqual(trick.call("overview", app_support=self.data)["count"], 0)

        reject("slots must be text.", slots=1)
        reject("A request ID is required.", request_id=" ")
        reject("The Workshop changed. Review it and try again.")
        reject("Start or continue a world first.", revision=0)
        trick.call("new_game", app_support=self.data, payload=START)
        reject("That part of the Workshop is still locked.")
        rowan_morning(self.data)
        before = trick.call("supplies", app_support=self.data)
        reject("That Commission is unavailable.", order="", slots="?")
        reject("That Commission is unavailable.", order="bad", slots="?")
        reject("That step is already complete or unavailable.", order="1ORI", slots="?")
        reject("Choose five valid slots, using a blank for an empty one.", slots="MOO,-,-, ,-")
        reject("Fill all five sockets before weaving.", slots="MOO,MOO,MOO,-,-")
        reject("This dream needs at least 20 stability.")
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.execute("UPDATE worlds SET ap=0")
        reject("You do not have enough of those ingredients.", slots="MOO,MOO,MOO,LAU,MEL")
        reject("You do not have enough action points.")
        self.assertEqual(trick.call("supplies", app_support=self.data)["stock"], before["stock"])
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.execute("UPDATE worlds SET phase='night'")
        reject("You cannot do that in this part of the day.", order="bad")
        self.assertFalse(
            trick.call("receipt", app_support=self.data, params={"request_id": "woven"})["found"]
        )

    def test_closed_letter_has_an_incompatible_status_but_stays_hidden_in_preview(self) -> None:
        self.morning()
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.execute("UPDATE commissions SET status='expired' WHERE id='2ROW'")
        self.assertEqual(
            self.weave(slots="?")["error"], "That step is already complete or unavailable."
        )
        hidden = trick.call(
            "preview", app_support=self.data, params={"order": "2ROW", "slots": "?"}
        )
        self.assertEqual(hidden["error"], "That Commission is unavailable.")

    def test_twenty_is_legal_for_both_tiers_and_nineteen_for_experiments(self) -> None:
        self.morning()
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript("""
                UPDATE worlds SET ap=3;
                UPDATE stock SET quantity=3;
                INSERT INTO commissions VALUES (1,'4MER','MER',4,'accepted',0,NULL,NULL,NULL);
            """)
        slots = "MOO,MEL,ORC,DUS,INK"
        self.assertEqual(self.weave(slots=slots)["dream"]["traits"][-1], 20)
        self.assertEqual(
            self.weave(request_id="two", revision=2, order="3MER", slots=slots)["dream"]["traits"][
                -1
            ],
            20,
        )
        self.assertEqual(
            self.weave(request_id="three", revision=3, order="4MER")["dream"]["traits"][-1], 19
        )
        self.assertEqual(
            self.weave(request_id="four", revision=4)["error"],
            "That step is already complete or unavailable.",
        )

    def test_overlapping_reactions_and_recipe_reuse_after_rollback(self) -> None:
        self.morning()
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript("""
                UPDATE worlds SET ap=2;
                UPDATE stock SET quantity=6;
                UPDATE cycles SET tree_stage='rooted';
                UPDATE drafts SET scene='26', selection='Growth', commission='3MER',
                    slots='OCE,MOO,OCE,MOO,OCE', tree='MOO,-,-,-,-,-,-,-,-,-,-';
            """)
        slots = "OCE,MOO,OCE,MOO,OCE"

        def preview() -> list[dict[str, Any]]:
            pairs: list[dict[str, Any]] = trick.call(
                "preview", app_support=self.data, params={"order": "2ROW", "slots": slots}
            )["reactions"]
            return pairs

        def save() -> dict[str, Any]:
            return trick.call("workshop", app_support=self.data)

        original = save()
        masked = preview()
        self.assertEqual(masked[0], {"left": 1})
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertFalse(self.weave(slots=slots)["ok"])
        self.assertEqual(preview(), masked)
        self.assertEqual(save(), original)
        first = self.weave(slots=slots)
        self.assertEqual(first["changes"]["discoveries"], ["R02"])
        self.assertEqual(
            first["changes"]["stock"],
            [{"item": "OCE", "quantity": -3}, {"item": "MOO", "quantity": -2}],
        )
        self.assertEqual(first["reactions"], preview())
        self.assertEqual([r["id"] for r in preview()], ["R02", "R01", "R02", "R01"])
        self.assertEqual(save()["draft"], original["draft"])
        second = self.weave(request_id="again", revision=2, order="3MER", slots=slots)
        self.assertEqual(second["changes"]["discoveries"], [])
        self.assertEqual(second["recipe"], first["recipe"])
        self.assertNotEqual(second["dream"]["id"], first["dream"]["id"])
        self.assertEqual(save()["draft"], {**original["draft"], "slots": "", "order": None})
        self.assertEqual(self.weave(slots=slots), first)
        self.assertEqual(save()["summary"]["ap"], 0)
        self.assertEqual(trick.call("overview", app_support=self.data)["count"], 2)


class PhaseEventTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        trick.call("new_game", app_support=self.data, payload=START)

    def seed(self, script: str) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript(script)

    def phase(self, revision: int, to: str, request: str = "move") -> dict[str, Any]:
        return trick.call(
            "phase",
            app_support=self.data,
            payload={"request_id": request, "revision": revision, "to": to},
        )

    def test_lesson_and_transition_checks_precede_any_changes(self) -> None:
        wrong = {"ok": False, "error": "You cannot do that in this part of the day."}
        lesson = {"ok": False, "error": "Finish Orion's lesson first."}
        self.assertEqual(
            self.phase(1, "night"),
            {"ok": False, "error": "That part of the Workshop is still locked."},
        )
        trick.call("repair_loom", app_support=self.data, payload=MEND)
        self.assertEqual(self.phase(2, "night"), lesson)
        self.assertEqual(self.phase(2, "morning"), wrong)
        afternoon = self.phase(2, "afternoon")
        self.assertEqual(afternoon["outstanding"], [])
        self.assertEqual(afternoon["summary"]["ap"], 6)
        self.assertEqual(self.phase(3, "night", "early"), lesson)
        trick.call("decide", app_support=self.data, payload={**ACCEPT, "revision": 3})
        before = trick.call("workshop", app_support=self.data)
        self.assertEqual(before["nextStep"], "Finish Orion's dream at the Loom.")
        self.assertEqual(self.phase(4, "night", "early"), lesson)
        for target in ("afternoon", "morning", "", "Night"):
            self.assertEqual(self.phase(4, target, "early"), wrong)
        self.assertEqual(trick.call("workshop", app_support=self.data), before)

    def test_return_before_delivery_preserves_today_and_replays_night(self) -> None:
        rowan_morning(self.data)
        self.assertEqual(
            self.phase(1, "night")["error"], "You cannot do that in this part of the day."
        )
        # A delivery on this same day in a retired Workshop cannot close the current Loom.
        self.seed("""
            INSERT INTO worlds VALUES (2,'1',2,'replaced',3,1,'night',219,5,1,0);
            INSERT INTO visitors VALUES (2,'ORI',8,1,NULL,NULL);
            INSERT INTO commissions VALUES (2,'3ORI','ORI',3,'delivered',0,3,99,NULL);
        """)
        self.phase(1, "afternoon")
        before = trick.call("workshop", app_support=self.data)
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertEqual(
                self.phase(2, "night", "begin"),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        night = self.phase(2, "night", "begin")
        self.assertEqual([letter["id"] for letter in night["outstanding"]], ["2ROW", "3MER"])
        self.assertEqual(self.phase(3, "afternoon", "back")["summary"], before["summary"])
        self.assertEqual(self.phase(2, "night", "begin"), night)
        self.assertEqual(
            self.phase(2, "afternoon", "begin")["error"],
            "This request was already used for a different action.",
        )
        self.assertEqual(
            self.phase(2, "night", "stale")["error"],
            "The Workshop changed. Review it and try again.",
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), {**before, "revision": 4})


class DraftTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        for event, payload in (("new_game", START), ("repair_loom", MEND), ("decide", ACCEPT)):
            trick.call(event, app_support=self.data, payload=payload)

    def save(self, **fields: object) -> dict[str, Any]:
        return trick.call(
            "save_draft",
            app_support=self.data,
            payload={"request_id": "midway", "revision": 3, **RESUME["draft"], **fields},
        )

    def test_checkpoint_errors_in_order(self) -> None:
        before = trick.call("workshop", app_support=self.data)
        cases: list[tuple[dict[str, object], str]] = [
            ({"request_id": "  "}, "A request ID is required."),
            ({"revision": 0, "tree": "?"}, "The Workshop changed. Review it and try again."),
            ({"tree": "?", "order": "unknown"}, "That part of the Workshop is still locked."),
            ({"scene": "26"}, "That part of the Workshop is still locked."),
            ({"scene": "08"}, "That part of the Workshop is still locked."),
            ({"order": "unknown", "slots": "?"}, "That Commission is unavailable."),
            (
                {"slots": "MEL, MOO,-,-,-", "scene": "31"},
                "Choose five valid slots, using a blank for an empty one.",
            ),
            ({"scene": "29", "selection": ""}, "Choose an available scene and selection."),
            ({"scene": "22", "selection": ""}, "Choose an available scene and selection."),
            ({"scene": "16"}, "Choose an available scene and selection."),
            ({"selection": "Growth"}, "Choose an available scene and selection."),
            ({"selection": "unknown"}, "Choose an available scene and selection."),
        ]
        for fields, message in cases:
            with self.subTest(fields=fields):
                self.assertEqual(self.save(**fields), {"ok": False, "error": message})
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        self.assertFalse(
            trick.call("receipt", app_support=self.data, params={"request_id": "midway"})["found"]
        )

    def test_failed_checkpoint_rolls_back_and_replay_cannot_revive_a_retired_run(self) -> None:
        before = trick.call("workshop", app_support=self.data)
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertEqual(
                self.save(), {"ok": False, "error": "Something went wrong. Try again."}
            )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        saved = self.save()
        self.assertEqual(
            self.save(slots=""),
            {"ok": False, "error": "This request was already used for a different action."},
        )
        trick.call(
            "new_game",
            app_support=self.data,
            payload={"request_id": "replace", "revision": 4, "replace": True},
        )
        self.assertEqual(self.save(), saved)
        self.assertEqual(trick.call("workshop", app_support=self.data)["draft"], FIRST["draft"])

    def test_tree_and_loom(self) -> None:
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.execute("UPDATE cycles SET tree_stage='rooted'")
        conn.close()
        for tree in (
            "MOO,-,-",
            "MOO,PEA,PEA,sea,-,-,-,-,-,-,-",
            "MOO,PEA,-,Sea,-,-,-,-,-,-,Growth",
        ):
            self.assertEqual(
                self.save(tree=tree, scene="31"),
                {"ok": False, "error": "Check the root, branches, motifs and emphasis."},
            )
        tree = "MOO,PEA,PEA,Sea,-,-,-,-,-,-,Growth"
        result = self.save(tree=tree, scene="26", selection="Growth")
        self.assertEqual(
            result["draft"], {**RESUME["draft"], "tree": tree, "scene": "26", "selection": "Growth"}
        )
        self.save(request_id="loom", revision=4, tree=tree)
        self.assertEqual(
            trick.call("workshop", app_support=self.data)["draft"],
            {**RESUME["draft"], "tree": tree},
        )

    def test_before_repair_and_before_play(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            self.data = Path(data)
            fields = {"scene": "02", "selection": "", "slots": "", "order": ""}
            self.assertEqual(
                self.save(revision=0, **fields),
                {"ok": False, "error": "Start or continue a world first."},
            )
            trick.call("new_game", app_support=self.data, payload=START)
            self.assertEqual(
                self.save(revision=1),
                {"ok": False, "error": "That part of the Workshop is still locked."},
            )
            self.assertEqual(self.save(revision=1, **fields)["draft"], FIRST["draft"])

    def test_partial_then_practice(self) -> None:
        stock = trick.call("supplies", app_support=self.data)
        result = self.save()
        self.assertEqual(
            result,
            {
                "ok": True,
                "request_id": "midway",
                "revision": 4,
                "draft": RESUME["draft"],
                "summary": ACCEPTED["summary"],
                "changes": ACCEPTED["changes"],
            },
        )
        self.assertEqual(trick.call("workshop", app_support=self.data)["draft"], RESUME["draft"])
        practice = self.save(request_id="free", revision=4, order="", slots="PEA,PEA,PEA,-,-")
        self.assertEqual(
            practice["draft"], {**RESUME["draft"], "order": None, "slots": "PEA,PEA,PEA,-,-"}
        )
        self.assertEqual(trick.call("workshop", app_support=self.data)["draft"], practice["draft"])
        self.assertEqual(trick.call("supplies", app_support=self.data), {**stock, "revision": 5})
        self.assertEqual(self.save(), result)


class WorkshopTest(unittest.TestCase):
    def test_preview_validation_and_empty_practice(self) -> None:
        with tempfile.TemporaryDirectory() as data:

            def compare(**params: str) -> dict[str, Any]:
                return trick.call("preview", app_support=data, params=params)

            self.assertEqual(compare(), {"ok": False, "error": "Missing order."})
            self.assertEqual(compare(order=""), {"ok": False, "error": "Missing slots."})
            self.assertEqual(
                compare(order="?", slots=""),
                {"ok": False, "error": "Start or continue a world first."},
            )
            trick.call("new_game", app_support=data, payload=START)
            self.assertEqual(
                compare(order="1ORI", slots=""),
                {"ok": False, "error": "That Commission is unavailable."},
            )
            for invalid in (
                "",
                "-,-,-,-",
                "-,-,-,-,-,-",
                "MOO, -,-,-,-",
                "moo,-,-,-,-",
                "MOO,,-,-,-",
            ):
                self.assertEqual(
                    compare(order="", slots=invalid),
                    {
                        "ok": False,
                        "error": "Choose five valid slots, using a blank for an empty one.",
                    },
                )
            result = compare(order="", slots="-,-,-,-,-")
            self.assertEqual(result["empty"], [1, 2, 3, 4, 5])
            self.assertEqual(result["traits"], [0, 0, 0, 0, 0, 0, 20])
            self.assertEqual(result["reason"], "That Commission is unavailable.")
            self.assertIsNone(result["match"])
            self.assertIsNone(result["payout"])

    def test_preview_lesson(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("new_game", app_support=data, payload=START)
            trick.call("repair_loom", app_support=data, payload=MEND)
            params = {"order": "1ORI", "slots": "MEL,MOO,LAU,OCE,PEA"}
            offer = trick.call("preview", app_support=data, params=params)
            self.assertEqual(offer["reason"], "That step is already complete or unavailable.")
            trick.call("decide", app_support=data, payload=ACCEPT)
            score = trick.call("preview", app_support=data, params=params)
            self.assertEqual(score["traits"], [99, 45, 52, 35, 27, 10, 100])
            self.assertEqual((score["match"], score["payout"]), (92, 99))
            self.assertTrue(score["canWeave"])
            self.assertIsNone(score["reason"])
            self.assertEqual(
                [c["bonus"] for c in score["contributions"]], [1225, 0, 875, 175, 1050]
            )
            partial = trick.call(
                "preview", app_support=data, params={"order": "1ORI", "slots": "MOO,OCE,MOO,MOO,-"}
            )
            self.assertEqual(partial["reactions"], [])
            self.assertEqual(partial["reason"], "Fill all five sockets before weaving.")
            self.assertIsNone(partial["match"])
            self.assertEqual(partial["missing"], [{"item": "MOO", "deficit": 1}])

    def test_preview_rowan_and_practice(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("new_game", app_support=data, payload=START)
            rowan_morning(Path(data))

            def compare(slots: str, order: str = "2ROW") -> dict[str, Any]:
                return trick.call(
                    "preview", app_support=data, params={"order": order, "slots": slots}
                )

            forward = compare("MOO,OCE,ORC,MEL,STA")
            self.assertEqual(forward["traits"], [55, 100, 40, 67, 79, 40, 38])
            self.assertEqual((forward["match"], forward["payout"]), (88, 138))
            known = {"left": 1, "id": "R01", "name": "Moonlit voyage", "delta": {"S": 10, "T": 10}}
            self.assertEqual(forward["reactions"], [known, {"left": 4}])
            reverse = compare("OCE,MOO,ORC,MEL,STA")
            self.assertEqual(reverse["traits"], [45, 100, 52, 55, 79, 50, 28])
            self.assertEqual((reverse["match"], reverse["payout"]), (84, 134))
            self.assertEqual(reverse["reactions"], [{"left": 1}, {"left": 4}])
            practice = compare("MOO,OCE,MOO,OCE,MOO", "")
            self.assertEqual(
                practice["reactions"], [known, {"left": 2}, {**known, "left": 3}, {"left": 4}]
            )
            self.assertIsNone(practice["match"])
            self.assertIsNone(practice["payout"])
            self.assertEqual(practice["traits"][2], 30)
            self.assertEqual(compare("MOO,OCE,ORC,MEL,STA"), forward)

    def test_preview_blockers_and_substitutions(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("new_game", app_support=data, payload=START)
            rowan_morning(Path(data))

            def compare(slots: str, order: str = "2ROW") -> dict[str, Any]:
                return trick.call(
                    "preview", app_support=data, params={"order": order, "slots": slots}
                )

            fragile = "MOO,ORC,DUS,IDE,LAU"
            warning = compare(fragile)
            self.assertEqual(warning["traits"][-1], 19)
            self.assertEqual(warning["reason"], "This dream needs at least 20 stability.")
            self.assertFalse(warning["stable"])
            self.assertTrue(compare(fragile, "3MER")["canWeave"])
            legal = compare("MOO,MEL,ORC,DUS,INK")
            self.assertEqual(legal["traits"][-1], 20)
            self.assertTrue(legal["canWeave"])
            self.assertEqual(len(legal["alternatives"]), 5)
            self.assertTrue(all(a["stable"] for a in legal["alternatives"]))
            self.assertFalse(compare(fragile, "1ORI")["canWeave"])
            short = compare("SUN,SUN,SUN,SUN,SUN", "3MER")
            self.assertEqual(short["penalties"], {"required": 15, "forbidden": 20})
            self.assertEqual(short["missing"], [{"item": "SUN", "deficit": 5}])
            self.assertIsNotNone(short["match"])
            with sqlite3.connect(Path(data) / "data.db") as conn:
                conn.executescript("""
                    UPDATE worlds SET ap=0;
                    UPDATE commissions SET late=1 WHERE id='2ROW';
                    UPDATE stock SET quantity=1 WHERE item='MOO';
                """)
            self.assertEqual(compare(fragile)["reason"], "You do not have enough action points.")
            self.assertEqual(compare("MOO,OCE,ORC,MEL,STA")["payout"], 124)
            triple = compare("MOO,MOO,MOO,ORC,STA")
            self.assertEqual(triple["missing"], [{"item": "MOO", "deficit": 2}])
            self.assertEqual(triple["reason"], "You do not have enough of those ingredients.")
            self.assertNotIn("MOO", [a["item"] for a in triple["alternatives"]])
            with sqlite3.connect(Path(data) / "data.db") as conn:
                conn.executescript(
                    "UPDATE worlds SET phase='night'; DELETE FROM stock; "
                    "INSERT INTO stock VALUES (1,'ORC',1),(1,'PEA',1),(1,'MOO',1);"
                )
            partial = compare("MOO,-,-,-,-")
            self.assertEqual(partial["reason"], "You cannot do that in this part of the day.")
            self.assertEqual(partial["alternatives"][0]["item"], "PEA")
            self.assertEqual(partial["alternatives"][1]["item"], "ORC")

    def test_supplies_first_morning(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            self.assertEqual(
                trick.call("supplies", app_support=data),
                {"ok": False, "error": "Start or continue a world first."},
            )
            trick.call("new_game", app_support=data, payload=START)
            result = trick.call("supplies", app_support=data)
            self.assertTrue(result["ok"])
            self.assertEqual(result["revision"], 1)
            self.assertFalse(result["routes"] or result["reserve"])
            self.assertFalse(result["bundleAvailable"] or result["barterAvailable"])
            self.assertEqual(len(result["stock"]), 25)
            self.assertEqual(
                [j for j in result["stock"] if j["quantity"]], FIRST["changes"]["stock"]
            )
            items = {item["id"]: item for item in result["items"]}
            self.assertEqual(len(items), 25)
            self.assertEqual(
                items["PEA"],
                {
                    "id": "PEA",
                    "name": "Silent Pearl",
                    "family": "Void",
                    "traits": [20, -5, -10, -5, -5, 10, 30],
                    "motif": "Silence",
                    "domain": "Harmony",
                    "price": 9,
                    "source": "Common",
                    "available": True,
                    "sources": [
                        {"id": "stall", "status": "locked"},
                        {"id": "sea", "status": "locked"},
                        {"id": "bundle", "status": "locked"},
                    ],
                },
            )
            self.assertFalse(items["STA"]["available"])
            self.assertEqual(items["ECH"]["sources"], [{"id": "barter", "status": "locked"}])

    def test_supplies_daily_and_cycle_allowances_are_separate_from_owned_stock(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            trick.call("new_game", app_support=data, payload=START)
            independent_dawn(Path(data))
            with sqlite3.connect(Path(data) / "data.db") as conn:
                conn.executescript("""
                    UPDATE worlds SET gold=0, ap=0, phase='night';
                    UPDATE cycles SET tree_stage='blooming';
                    DELETE FROM stock;
                """)
            conn.close()
            result = trick.call("supplies", app_support=data)
            self.assertTrue(result["bundleAvailable"])
            self.assertFalse(result["barterAvailable"])
            self.assertFalse(any(row["quantity"] for row in result["stock"]))
            self.assertFalse(any(item["available"] for item in result["items"]))
            self.assertEqual(
                result["reserve"],
                [
                    {"item": key, "quantity": 1}
                    for key in ("MOO", "BUD", "IDE", "OCE", "KTE", "PEA", "LAU")
                ],
            )
            with sqlite3.connect(Path(data) / "data.db") as conn:
                conn.executescript("""
                    UPDATE worlds SET phase='afternoon', ap=2;
                    UPDATE days SET bundle_claimed=1 WHERE day=3;
                    UPDATE cycles SET traded=1, tree_stage='rooted';
                    INSERT INTO stock VALUES (1,'PEA',2),(1,'MID',1);
                """)
            conn.close()
            used = trick.call("supplies", app_support=data)
            self.assertFalse(used["bundleAvailable"] or used["barterAvailable"] or used["reserve"])
            jars = {i["id"]: i for i in used["items"]}
            self.assertTrue(jars["MID"]["available"])
            self.assertEqual(jars["MID"]["sources"], [{"id": "tree", "status": "locked"}])
            self.assertEqual(jars["SEC"]["sources"], [{"id": "tree", "status": "granted"}])
            self.assertEqual(jars["ECH"]["sources"], [{"id": "barter", "status": "traded"}])
            self.assertIn({"id": "bundle", "status": "claimed"}, jars["PEA"]["sources"])
            self.assertIn({"id": "sea", "status": "open"}, jars["PEA"]["sources"])
            self.assertEqual(trick.call("supplies", app_support=data), used)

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
            with interrupt_receipt(Path(data)), redirect_stderr(StringIO()):
                self.assertEqual(
                    trick.call("preferences", app_support=data, payload=request),
                    {"ok": False, "error": "Something went wrong. Try again."},
                )
            self.assertEqual(trick.call("workshop", app_support=data), RESUME)
            self.assertEqual(trick.call("overview", app_support=data), {"ok": True, "count": 1})
            result = {**QUIET, "revision": 20, "summary": RESUME["summary"]}
            self.assertEqual(trick.call("preferences", app_support=data, payload=request), result)
            replacement = {"request_id": "replace", "revision": 20, "replace": True}
            self.assertEqual(
                trick.call("new_game", app_support=data, payload=replacement)["run"], 3
            )
            self.assertEqual(trick.call("preferences", app_support=data, payload=request), result)
            current = trick.call("workshop", app_support=data)
            self.assertEqual(current["summary"]["run"], 3)
            self.assertEqual(current["settings"], QUIET["settings"])
            self.assertEqual(current["revision"], 21)


class NewGameTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name)

    def test_first_morning(self) -> None:
        self.assertEqual(trick.call("new_game", app_support=self.data, payload=START), FIRST)
        self.assertEqual(
            trick.call("workshop", app_support=self.data),
            {
                **OPENING,
                "revision": 1,
                "summary": FIRST["summary"],
                "draft": FIRST["draft"],
                "influence": [0, 0, 0, 0, 0, 0],
                "nextStep": "Mend the Loom.",
            },
        )
        self.assertEqual(trick.call("overview", app_support=self.data), {"ok": True, "count": 0})

    def test_replay_conflict_and_revision_precede_confirmation(self) -> None:
        self.assertEqual(trick.call("new_game", app_support=self.data, payload=START), FIRST)
        current = {**PREFERENCES, "revision": 1}
        self.assertEqual(
            trick.call("preferences", app_support=self.data, payload=current)["revision"], 2
        )
        self.assertEqual(trick.call("new_game", app_support=self.data, payload=START), FIRST)
        for update, error in (
            ({"request_id": " "}, "A request ID is required."),
            ({"replace": 1}, "replace must be true or false."),
            ({"revision": True}, "revision must be a whole number."),
            ({"request_id": "quiet"}, "This request was already used for a different action."),
            ({"replace": True}, "This request was already used for a different action."),
            ({"revision": 2}, "This request was already used for a different action."),
            ({"request_id": "stale"}, "The Workshop changed. Review it and try again."),
            (
                {"request_id": "unsafe", "revision": 2},
                "Confirm before replacing your current world.",
            ),
        ):
            with self.subTest(update=update):
                self.assertEqual(
                    trick.call("new_game", app_support=self.data, payload={**START, **update}),
                    {"ok": False, "error": error},
                )
        self.assertEqual(trick.call("workshop", app_support=self.data)["revision"], 2)
        self.assertFalse(
            trick.call("receipt", app_support=self.data, params={"request_id": "unsafe"})["found"]
        )

    def test_even_confirmed_replacement_leaves_an_unreadable_workshop_intact(self) -> None:
        trick.call("workshop", app_support=self.data)
        saved_workshop(self.data)
        request = {"request_id": "restart", "revision": 19, "replace": True}
        for scene, settings in (("36", RESUME["settings"]), ("17", {})):
            with self.subTest(scene=scene):
                with sqlite3.connect(self.data / "data.db") as conn:
                    conn.execute("UPDATE drafts SET scene=? WHERE run=2", (scene,))
                    conn.execute("UPDATE profile SET settings=?", (json.dumps(settings),))
                conn.close()
                error = {"ok": False, "error": "Something went wrong. Try again."}
                self.assertEqual(trick.call("workshop", app_support=self.data), error)
                self.assertEqual(
                    trick.call("new_game", app_support=self.data, payload=request), error
                )
                self.assertFalse(
                    trick.call("receipt", app_support=self.data, params={"request_id": "restart"})[
                        "found"
                    ]
                )
                with sqlite3.connect(self.data / "data.db") as conn:
                    conn.execute("UPDATE drafts SET scene='17' WHERE run=2")
                    conn.execute("UPDATE profile SET settings=?", (json.dumps(RESUME["settings"]),))
                conn.close()
                self.assertEqual(trick.call("workshop", app_support=self.data), RESUME)

    def test_replacement_is_atomic_and_drops_the_old_checkpoint(self) -> None:
        trick.call("workshop", app_support=self.data)
        saved_book(self.data)
        request = {"request_id": "restart", "revision": 19, "replace": True}
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertEqual(
                trick.call("new_game", app_support=self.data, payload=request),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(trick.call("workshop", app_support=self.data), {**RESUME, "bookCount": 2})
        self.assertFalse(
            trick.call("receipt", app_support=self.data, params={"request_id": "restart"})["found"]
        )
        summary = {**FIRST["summary"], "run": 3}
        expected = {**FIRST, "request_id": "restart", "revision": 20, "summary": summary, "run": 3}
        for _ in range(2):
            self.assertEqual(
                trick.call("new_game", app_support=self.data, payload=request), expected
            )
        self.assertEqual(
            trick.call("workshop", app_support=self.data),
            {
                **OPENING,
                "revision": 20,
                "summary": summary,
                "draft": FIRST["draft"],
                "influence": [0, 0, 0, 0, 0, 0],
                "settings": RESUME["settings"],
                "bookCount": 2,
                "nextStep": "Mend the Loom.",
            },
        )
        self.assertEqual(trick.call("overview", app_support=self.data), {"ok": True, "count": 1})
        for page in BOOK:
            self.assertEqual(
                trick.call("book", app_support=self.data, params={"entry": str(page["id"])})[
                    "entry"
                ],
                page,
            )


class RepairLoomTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name)

    def test_first_stitch_reveals_one_available_letter_without_spending(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        before = trick.call("workshop", app_support=self.data)
        self.assertEqual(before["unlocks"], [])
        self.assertEqual(before["letters"], [])
        self.assertEqual(trick.call("repair_loom", app_support=self.data, payload=MEND), MENDED)
        self.assertEqual(
            trick.call("workshop", app_support=self.data),
            {
                **before,
                "revision": 2,
                "summary": MENDED["summary"],
                "letters": [MENDED["letter"]],
                "unlocks": ["loom", "correspondence"],
                "nextStep": "Read Orion's letter.",
            },
        )
        self.assertEqual(trick.call("overview", app_support=self.data), {"ok": True, "count": 0})

    def test_identity_then_revision_then_workshop_then_one_repair_per_run(self) -> None:
        def mend(**fields: object) -> object:
            return trick.call("repair_loom", app_support=self.data, payload={**MEND, **fields})

        self.assertEqual(mend(request_id=" "), {"ok": False, "error": "A request ID is required."})
        self.assertEqual(
            mend(), {"ok": False, "error": "The Workshop changed. Review it and try again."}
        )
        self.assertEqual(
            mend(revision=0), {"ok": False, "error": "Start or continue a world first."}
        )
        trick.call("new_game", app_support=self.data, payload=START)
        self.assertEqual(mend(), MENDED)
        before = trick.call("workshop", app_support=self.data)
        cases: list[tuple[dict[str, object], str]] = [
            ({"request_id": "first"}, "This request was already used for a different action."),
            ({"revision": 0}, "This request was already used for a different action."),
            ({"request_id": "again"}, "The Workshop changed. Review it and try again."),
            (
                {"request_id": "again", "revision": 2},
                "That step is already complete or unavailable.",
            ),
        ]
        for fields, message in cases:
            self.assertEqual(mend(**fields), {"ok": False, "error": message})
            self.assertEqual(trick.call("workshop", app_support=self.data), before)
        trick.call(
            "new_game",
            app_support=self.data,
            payload={
                "request_id": "restart",
                "revision": 2,
                "replace": True,
            },
        )
        self.assertEqual(mend(), MENDED)
        self.assertEqual(trick.call("workshop", app_support=self.data)["letters"], [])
        self.assertEqual(
            mend(request_id="new", revision=3),
            {
                **MENDED,
                "request_id": "new",
                "revision": 4,
                "summary": {**MENDED["summary"], "run": 2},
            },
        )

    def test_wrong_phase_precedes_repeat_repair(self) -> None:
        trick.call("workshop", app_support=self.data)
        saved_workshop(self.data)
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.execute("UPDATE worlds SET phase='afternoon' WHERE id=2")
        conn.close()
        before = trick.call("workshop", app_support=self.data)
        self.assertEqual(
            trick.call("repair_loom", app_support=self.data, payload={**MEND, "revision": 19}),
            {"ok": False, "error": "You cannot do that in this part of the day."},
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)

    def test_unexpected_extra_letter_rolls_back_the_whole_repair(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.execute(
                """INSERT INTO commissions(run,id,visitor,due_day,status,late)
                   VALUES (1,'1ROW','ROW',1,'available',0)"""
            )
        conn.close()
        before = trick.call("workshop", app_support=self.data)
        self.assertEqual(
            trick.call("repair_loom", app_support=self.data, payload=MEND),
            {"ok": False, "error": "Something went wrong. Try again."},
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)

    def test_interrupted_stitch_leaves_no_letter_grant_or_receipt(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        before = trick.call("workshop", app_support=self.data)
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertEqual(
                trick.call("repair_loom", app_support=self.data, payload=MEND),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        self.assertFalse(
            trick.call("receipt", app_support=self.data, params={"request_id": "mend"})["found"]
        )
        self.assertEqual(trick.call("repair_loom", app_support=self.data, payload=MEND), MENDED)


class LedgerTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        # Exercise Q08 through Pana without exposing the Query before delivery ships.
        self.queries = Trick(trick.migrations)

        @self.queries.handler("ledger")
        def ledger() -> dict[str, Any]:
            day = self.queries.param("day", int)
            with self.queries.db() as conn:
                conn.execute("PRAGMA query_only = ON")
                return read_ledger(conn, day)

    def ledger(self, day: str) -> dict[str, Any]:
        return self.queries.call("ledger", app_support=self.data, params={"day": day})

    def seed(self, script: str) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript(script)

    def test_ledger_traces_late_payout_and_influence_to_the_woven_dream(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        rowan_morning(self.data)
        self.seed("DROP TRIGGER no_discovery; UPDATE commissions SET late=1 WHERE id='2ROW';")
        for revision, (name, params) in enumerate(
            [
                ("weave", {"order": "2ROW", "slots": "MOO,OCE,ORC,MEL,STA"}),
                ("phase", {"to": "night"}),
                ("deliver", {"order": "2ROW"}),
            ],
            1,
        ):
            result = trick.call(
                name,
                app_support=self.data,
                payload={"request_id": name, "revision": revision, **params},
            )
            self.assertTrue(result["ok"], result)
        self.assertEqual(
            self.ledger("3")["lines"][-1],
            {
                "kind": "Delivery",
                "source": "2ROW",
                "dream": 1,
                "gold": 124,
                "ap": 0,
                "stock": [],
                "influenceDelta": [88, 0, 0, 0, 0, 0],
            },
        )

    def test_orion_projection_keeps_opening_stock_and_ap_separate_from_gold(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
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
        self.seed("""
            UPDATE worlds SET phase='night', gold=219;
            UPDATE commissions SET status='delivered', delivered_day=1, payout=99;
            INSERT INTO ledger_lines VALUES (3,1,1,'Delivery','1ORI',99,0,'[]','{"private":1}');
        """)
        before = trick.call("workshop", app_support=self.data)
        expected = {
            "ok": True,
            "revision": 4,
            "opening": 120,
            "lines": [
                {
                    "kind": "Start",
                    "source": "new_game",
                    "gold": 0,
                    "ap": 6,
                    "stock": FIRST["changes"]["stock"],
                },
                *BOOK[0]["ledger"][0]["lines"],
            ],
            "revenue": 99,
            "purchases": 0,
            "overhead": 0,
            "waived": 5,
            "closing": 219,
            "outstanding": [],
            "warnings": [],
            "closed": False,
        }
        self.assertEqual(self.ledger("1"), expected)
        self.assertEqual(self.ledger("1"), expected)
        self.assertEqual(trick.call("workshop", app_support=self.data), before)

    def test_second_waiver_and_capped_overhead_after_purchases(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        self.seed("""
            UPDATE worlds SET day=2, gold=102;
            UPDATE days SET closed=1, closing=120, overhead=0, waived=5;
            INSERT INTO days VALUES (1,2,120,0,NULL,NULL,NULL,0);
            INSERT INTO ledger_lines VALUES
                (2,1,2,'Purchase','STA',-18,0,'[{"item":"STA","quantity":1}]','{}');
        """)
        second = self.ledger("2")
        self.assertEqual(
            (second["purchases"], second["overhead"], second["waived"], second["closing"]),
            (18, 0, 5, 102),
        )

        self.seed("""
            UPDATE worlds SET day=3, gold=2;
            UPDATE days SET closed=1, closing=102, overhead=0, waived=5 WHERE day=2;
            INSERT INTO days VALUES (1,3,102,0,NULL,NULL,NULL,0);
            INSERT INTO ledger_lines VALUES
                (3,1,3,'Purchase','OCE',-100,0,'[{"item":"OCE","quantity":10}]','{}');
        """)
        third = self.ledger("3")
        self.assertEqual(
            (third["purchases"], third["overhead"], third["waived"], third["closing"]),
            (100, 2, 3, 0),
        )

    def test_rowan_close_counts_the_recorded_overhead_once_and_keeps_history(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        independent_dawn(self.data)
        self.seed("""
            UPDATE worlds SET gold=258, phase='night';
            INSERT INTO ledger_lines VALUES (2,1,3,'Delivery','2ROW',138,0,'[]','{}');
        """)
        projected = self.ledger("3")
        self.assertEqual(
            (
                projected["opening"],
                projected["revenue"],
                projected["overhead"],
                projected["waived"],
                projected["closing"],
            ),
            (120, 138, 5, 0, 253),
        )
        self.seed("""
            UPDATE days SET closed=1, closing=253, overhead=5, waived=0 WHERE day=3;
            INSERT INTO ledger_lines VALUES (3,1,3,'Overhead','3',-5,0,'[]','{}');
            UPDATE worlds SET day=4, phase='morning', gold=253;
            INSERT INTO days VALUES (1,4,253,0,NULL,NULL,NULL,0);
            INSERT INTO commissions VALUES (1,'4ELA','ELA',4,'accepted',0,NULL,NULL,NULL);
        """)
        self.assertEqual(
            self.ledger("3"),
            {
                **projected,
                "closed": True,
                "lines": [
                    *projected["lines"],
                    {"kind": "Overhead", "source": "3", "gold": -5, "ap": 0, "stock": []},
                ],
            },
        )

    def test_deadlines_use_original_fees_and_warn_only_when_newly_late(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        rowan_morning(self.data)
        self.seed("""
            UPDATE worlds SET phase='night';
            UPDATE commissions SET status='crafted' WHERE id='2ROW';
            INSERT INTO commissions VALUES
                (1,'2KEE','KEE',2,'crafted',1,NULL,NULL,NULL),
                (1,'3ELA','ELA',3,'available',0,NULL,NULL,NULL),
                (1,'3CLK','CLK',3,'declined',0,NULL,NULL,NULL);
            INSERT INTO recipes VALUES
                (1,1,'MOO,OCE,ORC,MEL,STA',0),
                (2,1,'MOO,MEL,IDE,DUS,LAU',0);
            INSERT INTO dreams VALUES
                (1,1,'2ROW',1,'[55,100,40,67,79,40,38]',88,3),
                (2,1,'2KEE',2,'[65,55,85,15,85,30,39]',85,2);
        """)
        before = trick.call("workshop", app_support=self.data)
        result = self.ledger("3")
        self.assertEqual(result["warnings"], ["2ROW", "3MER"])
        # Keeper's late fee is rounded once from 202.5 G.
        self.assertEqual(
            [
                (item["id"], item["visitor"], item["status"], item["onTimeFee"], item["lateFee"])
                for item in result["outstanding"]
            ],
            [
                ("2ROW", "ROW", "crafted", 138, 124),
                ("3MER", "MER", "accepted", 100, 90),
                ("2KEE", "KEE", "crafted", 203, 182),
            ],
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)

        self.seed("""
            UPDATE worlds SET day=5, gold=110;
            UPDATE commissions SET late=1 WHERE status IN ('accepted','crafted');
            UPDATE days SET closed=1, overhead=5, waived=0, closing=115 WHERE day=3;
            INSERT INTO days VALUES (1,5,110,0,NULL,NULL,NULL,0);
        """)
        carried = self.ledger("5")
        self.assertEqual(carried["warnings"], [])
        self.assertEqual(carried["outstanding"][0]["lateFee"], 124)

    def test_only_days_reached_in_the_active_workshop_are_available(self) -> None:
        self.assertEqual(self.ledger("x"), {"ok": False, "error": "day must be a whole number."})
        self.assertEqual(
            self.ledger("1"), {"ok": False, "error": "Start or continue a world first."}
        )
        trick.call("new_game", app_support=self.data, payload=START)
        independent_dawn(self.data)
        trick.call(
            "new_game",
            app_support=self.data,
            payload={"request_id": "replace", "revision": 1, "replace": True},
        )
        for day in ("0", "-1", "3", "9999999999999999999999"):
            with self.subTest(day=day):
                self.assertEqual(
                    self.ledger(day), {"ok": False, "error": "Choose a day you have reached."}
                )
        self.assertEqual(len(self.ledger("1")["lines"]), 1)

    def test_barter_and_gifts_only_show_public_stock_changes(self) -> None:
        trick.call("new_game", app_support=self.data, payload=START)
        independent_dawn(self.data)
        self.seed("""
            INSERT INTO ledger_lines VALUES
                (2,1,3,'Barter','PEA',0,0,'[{"item":"PEA","quantity":-1},
                    {"item":"ECH","quantity":1,"extra":"private"}]','{}'),
                (3,1,3,'Gift','C02',0,0,'[{"item":"SEC","quantity":1}]','{}');
        """)
        result = self.ledger("3")
        self.assertEqual(
            result["lines"],
            [
                {
                    "kind": "Barter",
                    "source": "PEA",
                    "gold": 0,
                    "ap": 0,
                    "stock": [{"item": "PEA", "quantity": -1}, {"item": "ECH", "quantity": 1}],
                },
                {
                    "kind": "Gift",
                    "source": "C02",
                    "gold": 0,
                    "ap": 0,
                    "stock": [{"item": "SEC", "quantity": 1}],
                },
            ],
        )
        self.assertEqual((result["revenue"], result["purchases"], result["closing"]), (0, 0, 115))


class BookTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name)

    def test_empty_book_before_play(self) -> None:
        self.assertEqual(
            trick.call("book", app_support=self.data, params={"entry": "0"}),
            {"ok": True, "revision": 0, "entries": [], "entry": None},
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), OPENING)

    def test_book_lists_all_workshops_in_seal_order(self) -> None:
        trick.call("overview", app_support=self.data)
        saved_workshop(self.data)
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript("""
                INSERT INTO years VALUES (4,1,2,'Harmony','Renewal','{}',1);
                INSERT INTO years VALUES (9,2,1,'Discovery','Growth','{}',1);
            """)
        conn.close()
        self.assertEqual(
            trick.call("book", app_support=self.data, params={"entry": "0"}),
            {
                "ok": True,
                "revision": 19,
                "entry": None,
                "entries": [
                    {"id": 9, "run": 2, "cycle": 1, "destiny": "Discovery", "emphasis": "Growth"},
                    {"id": 4, "run": 1, "cycle": 2, "destiny": "Harmony", "emphasis": "Renewal"},
                    {"id": 1, "run": 1, "cycle": 1, "destiny": "Harmony", "emphasis": "Growth"},
                ],
            },
        )

    def test_book_reopens_frozen_pages_without_replaying_rewards(self) -> None:
        trick.call("overview", app_support=self.data)
        saved_book(self.data)
        for page in [*BOOK, *BOOK]:
            self.assertEqual(
                trick.call("book", app_support=self.data, params={"entry": str(page["id"])}),
                {"ok": True, "revision": 19, "entry": page, "entries": []},
            )
            self.assertEqual(
                trick.call("workshop", app_support=self.data), {**RESUME, "bookCount": 2}
            )
            self.assertEqual(
                trick.call("overview", app_support=self.data), {"ok": True, "count": 1}
            )

    def test_book_incompatible_pages_are_retryable_and_isolated(self) -> None:
        trick.call("overview", app_support=self.data)
        saved_book(self.data)
        for version, path, bad in (
            (2, "$.closing", "788"),
            (1, "$.details", '[{"personal":"private"}]'),
            (1, "$.replies[0].text", '"generated story"'),
            (1, "$.forecast.scores", "[]"),
        ):
            with self.subTest(path=path), sqlite3.connect(self.data / "data.db") as conn:
                conn.execute(
                    "UPDATE years SET format_version=?,snapshot=json_set(?,?,json(?)) WHERE id=1",
                    (version, json.dumps(BOOK[0]), path, bad),
                )
            conn.close()
            self.assertEqual(
                trick.call("book", app_support=self.data, params={"entry": "1"}),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
            self.assertEqual(
                trick.call("book", app_support=self.data, params={"entry": "4"})["entry"], BOOK[1]
            )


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


class CommissionTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name)
        trick.call("new_game", app_support=self.data, payload=START)
        trick.call("repair_loom", app_support=self.data, payload=MEND)

    def inspect(self, order: str) -> dict[str, Any]:
        return trick.call("commission", app_support=self.data, params={"order": order})

    def seed(self, script: str) -> None:
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript(script)
        conn.close()

    def test_every_visitor_and_a_readable_fourth_offer(self) -> None:
        self.assertEqual(self.inspect("1ORI"), ORION)
        self.seed("""
            UPDATE worlds SET day=2,phase='afternoon';
            UPDATE commissions SET status='accepted',late=1;
            INSERT INTO commissions(run,id,visitor,due_day,status,late)
              SELECT run,'2'||visitor,visitor,2,
                 CASE WHEN visitor IN ('CLK','CAR') THEN 'accepted' ELSE 'available' END,0
              FROM visitors WHERE visitor!='ORI';
        """)
        before = trick.call("workshop", app_support=self.data)
        for visitor, request, tier, fee, target, weights, required, forbidden in [
            (
                "CLK",
                "A day without clocks",
                "R",
                70,
                [70, 55, 55, 25, 45, 30, 70],
                [2, 1, 2, 1, 1, 1, 1],
                "Silence",
                "Time",
            ),
            (
                "CAR",
                "Land beyond the map",
                "P",
                100,
                [35, 65, 30, 85, 75, 60, 45],
                [1, 1, 1, 2, 2, 1, 1],
                "Road",
                None,
            ),
            (
                "ROW",
                "A familiar sea and a new island",
                "P",
                100,
                [60, 80, 50, 80, 65, 30, 50],
                [1, 1, 2, 2, 1, 1, 1],
                "Sea",
                None,
            ),
            (
                "ELA",
                "A color never painted",
                "P",
                100,
                [30, 90, 25, 45, 95, 55, 40],
                [1, 2, 1, 1, 2, 1, 1],
                "Bloom",
                None,
            ),
            (
                "MER",
                "A face that cannot exist",
                "X",
                100,
                [20, 75, 20, 55, 90, 90, 10],
                [1, 1, 1, 1, 2, 2, 1],
                "Shadow",
                "Sun",
            ),
            (
                "KEE",
                "A vanished market",
                "L",
                150,
                [55, 70, 95, 30, 65, 45, 65],
                [1, 2, 2, 1, 1, 1, 1],
                "Time",
                None,
            ),
            (
                "DRE",
                "A seed's first dream",
                "P",
                100,
                [80, 70, 40, 25, 65, 20, 75],
                [2, 1, 1, 1, 2, 1, 1],
                "Seed",
                "Shadow",
            ),
        ]:
            with self.subTest(visitor=visitor):
                order = "2" + visitor
                status = "accepted" if visitor in ("CLK", "CAR") else "available"
                letter = {
                    **ORION["letter"],
                    "id": order,
                    "visitor": visitor,
                    "request": request,
                    "tier": tier,
                    "fee": fee,
                    "dueDay": 2,
                    "status": status,
                }
                self.assertEqual(
                    self.inspect(order),
                    {
                        **ORION,
                        "letter": letter,
                        "target": target,
                        "weights": weights,
                        "required": required,
                        "forbidden": forbidden,
                        "canAccept": False,
                    },
                )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        self.seed(
            "UPDATE commissions SET status='delivered' WHERE id='1ORI'; "
            "UPDATE worlds SET phase='night'"
        )
        for key in ("canAccept", "canAsk"):
            self.assertFalse(self.inspect("2ROW")[key])
        self.seed("UPDATE worlds SET phase='morning',day=3")
        self.assertTrue(self.inspect("2ROW")["canAccept"])

    def test_crafted_lesson_then_delivery_hides_queued_reply_until_dawn(self) -> None:
        self.seed("""
            UPDATE visitors SET clue_known=1 WHERE visitor='ORI';
            UPDATE commissions SET status='crafted',
              reply='“I counted a new star.” Light the telescope.';
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,OCE,PEA',0);
            INSERT INTO dreams VALUES (7,1,'1ORI',1,'[99,45,52,35,27,10,100]',92,1);
        """)
        expected = {
            **ORION,
            "letter": WEAVE["letter"],
            "canAccept": False,
            "canAsk": False,
            "dream": WEAVE["dream"],
            "projectedPayout": 99,
            "trustDelta": 8,
        }
        for _ in range(2):
            self.assertEqual(self.inspect("1ORI"), expected)
        self.seed("""
            UPDATE visitors SET trust=8 WHERE visitor='ORI';
            UPDATE commissions SET status='delivered',payout=99,delivered_day=1;
        """)
        delivered = {**WEAVE["letter"], "status": "delivered", "payout": 99, "trust": 8}
        self.assertEqual(
            self.inspect("1ORI"),
            {**expected, "letter": delivered, "projectedPayout": None, "trustDelta": None},
        )
        self.seed("UPDATE worlds SET day=2; UPDATE commissions SET status='resolved';")
        self.assertEqual(
            self.inspect("1ORI")["letter"]["reply"], "“I counted a new star.” Light the telescope."
        )

    def test_late_factor_applied_once_and_trust_clamped(self) -> None:
        self.seed("""
            UPDATE worlds SET day=4,phase='night';
            INSERT INTO commissions VALUES (1,'2ROW','ROW',2,'crafted',1,NULL,NULL,NULL);
            INSERT INTO recipes VALUES (2,1,'MOO,OCE,ORC,MEL,STA',0);
            INSERT INTO dreams VALUES (8,1,'2ROW',2,'[55,100,40,67,79,40,38]',88,2);
        """)
        for match, trust, payout, delta in [
            (88, 0, 124, 8),
            (85, 99, 122, 1),
            (84, 91, 121, 4),
            (70, 99, 108, 1),
            (69, 55, 107, 0),
            (50, 10, 90, 0),
            (49, 9, 89, -3),
            (10, 1, 54, -1),
            (0, 0, 45, 0),
        ]:
            with self.subTest(match=match), sqlite3.connect(self.data / "data.db") as conn:
                conn.execute("UPDATE dreams SET match=? WHERE id=8", (match,))
                conn.execute("UPDATE visitors SET trust=? WHERE visitor='ROW'", (trust,))
            conn.close()
            reply = self.inspect("2ROW")
            self.assertEqual((reply["projectedPayout"], reply["trustDelta"]), (payout, delta))

    def test_reused_seal_never_reads_a_retired_workshop(self) -> None:
        self.seed("""
            UPDATE worlds SET day=2;
            UPDATE visitors SET trust=60, clue_known=1;
            UPDATE commissions SET status='resolved',reply='Old reply';
            INSERT INTO commissions VALUES (1,'2ROW','ROW',2,'available',0,NULL,NULL,NULL);
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,OCE,PEA',0);
            INSERT INTO dreams VALUES (7,1,'1ORI',1,'[99,45,52,35,27,10,100]',92,1);
        """)
        trick.call(
            "new_game",
            app_support=self.data,
            payload={"request_id": "replace", "revision": 2, "replace": True},
        )
        missing = {"ok": False, "error": "That Commission is unavailable."}
        self.assertEqual(self.inspect("1ORI"), missing)
        trick.call(
            "repair_loom", app_support=self.data, payload={"request_id": "again", "revision": 3}
        )
        self.assertEqual(self.inspect("2ROW"), missing)
        self.assertEqual(self.inspect("1ORI"), {**ORION, "revision": 4})
        self.seed("UPDATE worlds SET status='replaced'")
        self.assertEqual(
            self.inspect("1ORI"), {"ok": False, "error": "Start or continue a world first."}
        )

    def test_invalid_weave_is_retryable_without_disclosing_invalid_slots(self) -> None:
        self.seed("""
            UPDATE commissions SET status='crafted';
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,UNKNOWN,PEA',0);
            INSERT INTO dreams VALUES (7,1,'1ORI',1,'[99,45,52,35,27,10,100]',92,1);
        """)
        for _ in range(2):
            self.assertEqual(
                self.inspect("1ORI"), {"ok": False, "error": "Something went wrong. Try again."}
            )

    def test_closed_offers_and_mixed_counter(self) -> None:
        self.seed("""
            UPDATE worlds SET day=2;
            UPDATE commissions SET status='crafted',late=1;
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,OCE,PEA',0);
            INSERT INTO dreams VALUES (7,1,'1ORI',1,'[99,45,52,35,27,10,100]',92,1);
            INSERT INTO commissions(run,id,visitor,due_day,status,late) VALUES
              (1,'2CLK','CLK',2,'declined',0),(1,'2CAR','CAR',2,'expired',0),
              (1,'2DRE','DRE',2,'accepted',0),(1,'2ELA','ELA',2,'accepted',0),
              (1,'2ROW','ROW',2,'available',0);
        """)
        for order in ("2CLK", "2CAR"):
            self.assertEqual(
                self.inspect(order), {"ok": False, "error": "That Commission is unavailable."}
            )
        self.assertFalse(self.inspect("2ROW")["canAccept"])
        self.assertTrue(self.inspect("2ROW")["canAsk"])
        self.assertEqual(self.inspect("1ORI")["projectedPayout"], 89)

    def decide(self, **fields: object) -> dict[str, Any]:
        return trick.call("decide", app_support=self.data, payload={**ACCEPT, **fields})

    def test_accept_without_asking_reveals_the_clue_and_advances_the_lesson(self) -> None:
        self.assertIsNone(self.inspect("1ORI")["letter"]["clue"])
        self.assertEqual(self.decide(), ACCEPTED)
        self.assertEqual(
            self.inspect("1ORI"),
            {**ORION, "revision": 3, "letter": ACCEPTED["letter"], "canAccept": False},
        )
        current = trick.call("workshop", app_support=self.data)
        self.assertEqual(current["letters"], [ACCEPTED["letter"]])
        self.assertEqual(current["nextStep"], "Finish Orion's dream at the Loom.")

    def test_decision_rules_and_replay_in_contract_order(self) -> None:
        before = trick.call("workshop", app_support=self.data)
        cases: list[tuple[dict[str, object], str]] = [
            ({"request_id": " ", "revision": 0}, "A request ID is required."),
            (
                {"request_id": "mend", "revision": 0},
                "This request was already used for a different action.",
            ),
            ({"revision": 1, "order": "missing"}, "The Workshop changed. Review it and try again."),
            ({"order": "1ori", "choice": "later"}, "That Commission is unavailable."),
            ({"choice": "decline"}, "Finish Orion's lesson first."),
            ({"choice": "Accept"}, "Choose accept or decline."),
        ]
        for fields, message in cases:
            with self.subTest(fields=fields):
                self.assertEqual(self.decide(**fields), {"ok": False, "error": message})
                self.assertEqual(trick.call("workshop", app_support=self.data), before)
        self.assertEqual(self.decide(), ACCEPTED)
        after = trick.call("workshop", app_support=self.data)
        self.assertEqual(
            self.decide(choice="decline"),
            {"ok": False, "error": "This request was already used for a different action."},
        )
        self.assertEqual(
            self.decide(request_id="again", revision=3, choice="later"),
            {"ok": False, "error": "That step is already complete or unavailable."},
        )
        self.assertEqual(trick.call("workshop", app_support=self.data), after)
        trick.call(
            "new_game",
            app_support=self.data,
            payload={**START, "replace": True, "request_id": "restart", "revision": 3},
        )
        self.assertEqual(self.decide(), ACCEPTED)
        self.assertEqual(
            self.decide(request_id="locked", revision=4),
            {"ok": False, "error": "That part of the Workshop is still locked."},
        )
        self.assertEqual(trick.call("workshop", app_support=self.data)["letters"], [])

    def test_decision_at_night_fails_before_reference_or_status(self) -> None:
        self.seed("UPDATE worlds SET phase='night';")
        before = trick.call("workshop", app_support=self.data)
        for order in ("missing", "1ORI"):
            self.assertEqual(
                self.decide(order=order),
                {"ok": False, "error": "You cannot do that in this part of the day."},
            )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)

    def test_last_place_and_decline_with_carried_work_and_known_clues(self) -> None:
        self.seed("""
            UPDATE worlds SET day=3,phase='afternoon';
            UPDATE commissions SET status='resolved';
            UPDATE visitors SET trust=23,clue_known=1 WHERE visitor IN ('ELA','ORI');
            INSERT INTO commissions(run,id,visitor,due_day,status,late) VALUES
                (1,'2ROW','ROW',2,'crafted',1),(1,'2CLK','CLK',2,'accepted',1),
                (1,'3ELA','ELA',3,'available',0),(1,'3ORI','ORI',3,'available',0);
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,OCE,PEA',0);
            INSERT INTO dreams VALUES (7,1,'2ROW',1,'[99,45,52,35,27,10,100]',88,2);
        """)
        elara = self.inspect("3ELA")["letter"]
        self.assertEqual(elara["clue"], "Surprise me with something alive.")
        third = self.decide(order="3ELA", request_id="third")
        self.assertEqual(third["placesLeft"], 0)
        self.assertEqual(third["letter"], {**elara, "status": "accepted"})
        fourth = self.inspect("3ORI")
        self.assertFalse(fourth["canAccept"])
        self.assertEqual(fourth["letter"]["clue"], "Let the sky hold still.")
        full = trick.call("workshop", app_support=self.data)
        for order, choice, error in [
            ("2ROW", "accept", "That step is already complete or unavailable."),
            ("3ORI", "accept", "All three places are taken."),
            ("3ORI", "later", "Choose accept or decline."),
        ]:
            self.assertEqual(
                self.decide(order=order, revision=3, choice=choice), {"ok": False, "error": error}
            )
            self.assertEqual(trick.call("workshop", app_support=self.data), full)
        self.assertEqual(self.inspect("3ORI"), fourth)
        declined = self.decide(order="3ORI", revision=3, choice="decline", request_id="no")
        self.assertEqual(
            declined,
            {
                **third,
                "request_id": "no",
                "revision": 4,
                "letter": {**fourth["letter"], "status": "declined"},
                "changes": ACCEPTED["changes"],
            },
        )
        remaining = [letter for letter in full["letters"] if letter["id"] != "3ORI"]
        self.assertEqual(
            trick.call("workshop", app_support=self.data),
            {
                **full,
                "revision": 4,
                "letters": remaining,
            },
        )
        self.assertEqual(
            self.inspect("3ORI"), {"ok": False, "error": "That Commission is unavailable."}
        )
        self.assertEqual(
            self.decide(order="3ORI", revision=4),
            {"ok": False, "error": "That step is already complete or unavailable."},
        )
        self.assertEqual(self.inspect("1ORI")["letter"]["trust"], 23)

    def test_interrupted_acceptance_rolls_back_clue_place_and_receipt(self) -> None:
        before = trick.call("workshop", app_support=self.data)
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertEqual(
                self.decide(), {"ok": False, "error": "Something went wrong. Try again."}
            )
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        self.assertEqual(self.inspect("1ORI"), ORION)
        receipt = trick.call(
            "receipt", app_support=self.data, params={"request_id": "accept-orion"}
        )
        self.assertFalse(receipt["found"])
        self.assertEqual(self.decide(), ACCEPTED)


class AskClueTest(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.data = Path(tmp.name)
        trick.call("new_game", app_support=self.data, payload=START)
        trick.call("repair_loom", app_support=self.data, payload=MEND)

    def ask(self, **fields: object) -> dict[str, Any]:
        return trick.call("ask_clue", app_support=self.data, payload={**ASK, **fields})

    def test_free_clue_keeps_the_request_open_and_survives_reopening(self) -> None:
        before = trick.call("workshop", app_support=self.data)
        self.assertEqual(self.ask(), ASKED)
        self.assertEqual(
            trick.call("workshop", app_support=self.data),
            {**before, "revision": 3, "letters": [ASKED["letter"]]},
        )
        self.assertEqual(
            trick.call("commission", app_support=self.data, params={"order": "1ORI"}),
            {**ORION, "revision": 3, "letter": ASKED["letter"]},
        )

    def test_rejects_in_contract_order_without_a_receipt_or_changed_letter(self) -> None:
        def rejected(message: str, **fields: object) -> None:
            before = trick.call("workshop", app_support=self.data)
            self.assertEqual(self.ask(**fields), {"ok": False, "error": message})
            self.assertEqual(trick.call("workshop", app_support=self.data), before)
            self.assertFalse(
                trick.call("receipt", app_support=self.data, params={"request_id": "sky"})["found"]
            )

        rejected("A request ID is required.", request_id=" ", revision=0)
        rejected(
            "This request was already used for a different action.", request_id="mend", revision=1
        )
        rejected("The Workshop changed. Review it and try again.", revision=1, order="unknown")
        with sqlite3.connect(self.data / "data.db", isolation_level=None) as conn:
            conn.execute("UPDATE worlds SET phase='night',repaired=0")
            rejected("That part of the Workshop is still locked.", order="unknown")
            conn.execute("UPDATE worlds SET repaired=1")
            rejected("You cannot do that in this part of the day.", order="unknown")
            conn.execute("UPDATE worlds SET phase='afternoon', day=2")
            rejected("That Commission is unavailable.", order="1ori")
            for status in ("crafted", "delivered", "resolved", "declined", "expired"):
                conn.execute("UPDATE commissions SET status=?", (status,))
                rejected("That step is already complete or unavailable.")

    def test_interrupt_then_repeat_and_replay_preserves_original_receipt(self) -> None:
        before = trick.call("workshop", app_support=self.data)
        with interrupt_receipt(self.data), redirect_stderr(StringIO()):
            self.assertEqual(self.ask(), {"ok": False, "error": "Something went wrong. Try again."})
        self.assertEqual(trick.call("workshop", app_support=self.data), before)
        params = {"request_id": "sky"}
        self.assertFalse(trick.call("receipt", app_support=self.data, params=params)["found"])
        self.assertEqual(self.ask(), ASKED)
        self.assertEqual(
            self.ask(request_id="again", revision=3),
            {**ASKED, "request_id": "again", "revision": 4},
        )
        self.assertEqual(self.ask(), ASKED)
        self.assertEqual(
            self.ask(order="2ROW"),
            {"ok": False, "error": "This request was already used for a different action."},
        )
        self.assertEqual(
            trick.call("receipt", app_support=self.data, params=params),
            {"ok": True, "revision": 4, "found": True, "event": "ask_clue", "result": ASKED},
        )

    def test_full_counter_allows_both_offers_and_accepted_letters_for_free(self) -> None:
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript("""
                UPDATE worlds SET day=2,phase='afternoon',ap=0,gold=0;
                UPDATE commissions SET status='accepted',late=1;
                INSERT INTO commissions(run,id,visitor,due_day,status,late) VALUES
                    (1,'2CAR','CAR',2,'accepted',0), (1,'2CLK','CLK',2,'accepted',0),
                    (1,'2ROW','ROW',2,'available',0);
            """)
        for order, clue in (
            (
                "2ROW",
                "I want to recognize the waves, "
                "but just once I'd like to be surprised by the shore.",
            ),
            ("1ORI", "Let the sky hold still."),
        ):
            before = trick.call("workshop", app_support=self.data)
            terms = trick.call("commission", app_support=self.data, params={"order": order})
            self.assertTrue(terms["canAsk"])
            self.assertFalse(terms["canAccept"])
            revision = before["revision"]
            reply = self.ask(request_id=order, order=order, revision=revision)
            self.assertEqual(reply["letter"], {**terms["letter"], "clue": clue})
            self.assertEqual(reply["changes"], ASKED["changes"])
            for letter in before["letters"]:
                if letter["id"] == order:
                    letter["clue"] = clue
            self.assertEqual(
                trick.call("workshop", app_support=self.data), {**before, "revision": revision + 1}
            )
