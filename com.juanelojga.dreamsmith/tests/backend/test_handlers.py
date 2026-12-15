"""Integration tests: install.sh, then the handlers the way Pana runs them
(bash scripts/run.sh, TRICK_* variables, 30 s, one JSON document on stdout),
plus the manifest checks the validator and the installer make."""

import json
import os
import shutil
import sqlite3
import subprocess
import tempfile
import unittest
from pathlib import Path
from typing import Any

from saves import (
    ACCEPT,
    ACCEPTED,
    ASK,
    ASKED,
    BOOK,
    FIRST,
    FIRST_NIGHT,
    MEND,
    MENDED,
    OPENING,
    ORION,
    PREFERENCES,
    QUIET,
    RESUME,
    ROUTES,
    START,
    WEAVE,
    independent_dawn,
    interrupt_receipt,
    rowan_morning,
    saved_book,
    saved_receipt,
    saved_workshop,
)

ROOT = Path(__file__).resolve().parents[2]
RUN = ROOT / "scripts" / "run.sh"
MANIFEST = json.loads((ROOT / "manifest.json").read_text())
TYPES = {"string", "integer", "number", "boolean"}


class Handlers(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.run_script = RUN
        self.data = Path(tmp.name) / "data"  # install.sh creates it
        self.env = {**os.environ, "TRICK_APP_SUPPORT": str(self.data)}
        for _ in range(2):  # install.sh must be safe to run again
            subprocess.run(["bash", ROOT / "install.sh"], env=self.env, check=True, timeout=30)

    def run_handler(self, kind: str, name: str, /, **values: object) -> dict[str, Any]:
        env = {**self.env, f"TRICK_{kind}": name}
        for key, value in values.items():
            if kind == "EVENT":
                env[f"TRICK_PAYLOAD_{key.upper()}"] = json.dumps(value)
            else:
                env[f"TRICK_PARAM_{key.upper()}"] = str(value)
        out = subprocess.run(
            ["bash", self.run_script],
            env=env,
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        )
        reply: dict[str, Any] = json.loads(out.stdout)  # the server's "invalid JSON" check
        return reply

    def test_overview_counts(self) -> None:
        self.assertEqual(self.run_handler("QUERY", "overview"), {"ok": True, "count": 0})

    def test_uninstall_removes_the_data(self) -> None:
        self.assertTrue(self.data.is_dir())
        subprocess.run(["bash", ROOT / "uninstall.sh"], env=self.env, check=True, timeout=30)
        self.assertFalse(self.data.exists())

    def test_workshop_reopens_fresh_and_legacy(self) -> None:
        for count in (0, 2):
            if count:
                self.data = self.data.parent / "legacy"
                self.data.mkdir()
                self.env["TRICK_APP_SUPPORT"] = str(self.data)
                with sqlite3.connect(self.data / "data.db") as conn:
                    conn.executescript("""
                        CREATE TABLE dreams(id INTEGER PRIMARY KEY);
                        INSERT INTO dreams VALUES (3), (6);
                        PRAGMA user_version=1;
                    """)
                conn.close()
            for _ in range(2):
                subprocess.run(["bash", ROOT / "install.sh"], env=self.env, check=True, timeout=30)
                self.assertEqual(self.run_handler("QUERY", "workshop"), OPENING)
                self.assertEqual(
                    self.run_handler("QUERY", "overview"), {"ok": True, "count": count}
                )

            self.assertEqual(self.run_handler("EVENT", "new_game", **START), FIRST)
            self.assertEqual(self.run_handler("QUERY", "overview"), {"ok": True, "count": count})

    def test_orion_close_recovers_after_receipt_failure_and_a_lost_reply(self) -> None:
        for event, fields in (("new_game", START), ("repair_loom", MEND), ("decide", ACCEPT)):
            self.assertTrue(self.run_handler("EVENT", event, **fields)["ok"])
        self.run_handler(
            "EVENT",
            "weave",
            request_id="lesson",
            revision=3,
            order="1ORI",
            slots=WEAVE["dream"]["slots"],
        )
        self.run_handler("EVENT", "phase", request_id="night", revision=4, to="night")
        intent = {"request_id": "close", "revision": 5, "accept_late": False}
        self.assertEqual(
            self.run_handler("EVENT", "end_day", **intent),
            {"ok": False, "error": "Finish Orion's lesson first."},
        )
        self.run_handler("EVENT", "deliver", request_id="deliver", revision=5, order="1ORI")
        intent = {"request_id": "dawn", "revision": 6, "accept_late": False}
        night = self.run_handler("QUERY", "workshop")
        ledger = self.run_handler("QUERY", "ledger", day="1")
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "end_day", **intent),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), night)
        self.assertEqual(self.run_handler("QUERY", "ledger", day="1"), ledger)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="dawn")["found"])

        self.run_handler("EVENT", "end_day", **intent)  # Lose the first success.
        receipt = self.run_handler("QUERY", "receipt", request_id="dawn")
        self.assertEqual((receipt["event"], receipt["revision"]), ("end_day", 7))
        result = receipt["result"]
        self.assertEqual((result["closedDay"], result["balance"]), (1, 219))
        self.assertEqual(result["changes"]["discoveries"], ["C01"])
        self.assertEqual(len(result["replies"]), 1)
        morning = self.run_handler("QUERY", "workshop")
        self.assertEqual(result["summary"], morning["summary"])
        self.assertEqual(
            morning["summary"],
            {**WEAVE["summary"], "day": 2, "phase": "morning", "ap": 6, "gold": 219},
        )
        self.assertEqual(morning["influence"], [0, 0, 0, 0, 92, 0])
        self.assertEqual(morning["unlocks"], ["loom", "correspondence", "map", "stall", "journal"])
        offers = [row["id"] for row in morning["letters"] if row["status"] == "available"]
        self.assertCountEqual(
            offers, ["2ORI", "2CLK", "2CAR", "2ROW", "2ELA", "2MER", "2KEE", "2DRE"]
        )
        self.assertEqual(
            self.run_handler("QUERY", "commission", order="1ORI")["letter"]["reply"],
            "“I counted a new star.” Light the telescope.",
        )
        self.assertEqual(self.run_handler("EVENT", "end_day", **intent), result)
        for change, error in (
            ({"accept_late": True}, "This request was already used for a different action."),
            ({"request_id": "stale"}, "The Workshop changed. Review it and try again."),
        ):
            self.assertEqual(
                self.run_handler("EVENT", "end_day", **{**intent, **change}),
                {"ok": False, "error": error},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), morning)
        settled = self.run_handler("QUERY", "ledger", day="1")
        self.assertTrue(settled["closed"])
        self.assertEqual((settled["closing"], settled["overhead"], settled["waived"]), (219, 0, 5))
        self.assertEqual(self.run_handler("QUERY", "ledger", day="2")["opening"], 219)

    def test_resume_after_reinstall(self) -> None:
        saved_workshop(self.data)
        subprocess.run(["bash", ROOT / "install.sh"], env=self.env, check=True, timeout=30)
        self.assertEqual(self.run_handler("QUERY", "workshop"), RESUME)

    def test_incompatible_workshop_is_never_replaced(self) -> None:
        saved_workshop(self.data, version="unknown")
        for _ in range(2):
            self.assertEqual(
                self.run_handler("QUERY", "workshop"),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
            self.assertEqual(self.run_handler("QUERY", "overview"), {"ok": True, "count": 1})

    def test_invalid_content_cannot_change_a_saved_workshop(self) -> None:
        saved_workshop(self.data)
        # Simulate a damaged installation without touching the real package.
        package = self.data.parent / "trick"
        shutil.copytree(ROOT / "backend", package / "backend")
        shutil.copytree(ROOT / "scripts", package / "scripts")
        self.run_script = package / "scripts" / "run.sh"
        path = package / "backend" / "catalog-1.json"
        published = path.read_text()
        for section, key, field, value in (
            ("ingredients", "MOO", "traits", [1]),
            ("visitors", "ORI", "required", "Unknown"),
            ("routes", "sea", "guarantee", "XYZ"),
            ("reactions", "R02", "pair", ["MOO", "OCE"]),
            ("milestones", "rooted", "grants", ["MID"]),
            ("scenes", "01", "illustration", "99"),
        ):
            with self.subTest(section=section):
                catalog = json.loads(published)
                catalog[section][key][field] = value
                path.write_text(json.dumps(catalog))
                self.assertEqual(
                    self.run_handler("QUERY", "workshop"),
                    {"ok": False, "error": "Something went wrong. Try again."},
                )
        path.write_text(published)
        self.assertEqual(self.run_handler("QUERY", "workshop"), RESUME)

    def test_preferences_receipt_after_a_lost_reply(self) -> None:
        self.run_handler("EVENT", "preferences", **PREFERENCES)
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id=PREFERENCES["request_id"]),
            {"ok": True, "revision": 1, "found": True, "event": "preferences", "result": QUIET},
        )
        self.assertEqual(self.run_handler("QUERY", "workshop")["revision"], 1)

    def test_receipt_replies(self) -> None:
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="before-play"),
            {"ok": True, "revision": 0, "found": False, "event": None, "result": None},
        )
        self.assertEqual(
            self.run_handler("QUERY", "receipt"),
            {"ok": False, "error": "Missing request_id."},
        )
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="  "),
            {"ok": False, "error": "A request ID is required."},
        )
        self.assertEqual(self.run_handler("QUERY", "workshop"), OPENING)

    def test_receipts_after_later_writes(self) -> None:
        saved_workshop(self.data)
        saved_receipt(self.data, "weave", WEAVE)
        ack = {"ok": True, "request_id": "private", "revision": 17, "applied": True}
        saved_receipt(self.data, "story_choice", ack)
        self.env["TRICK_CALLER_ROLE"] = "guest"
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="private"),
            {"ok": False, "error": "Only the Workshop owner can use this feature."},
        )
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="Weave-7"),
            {"ok": True, "revision": 19, "found": True, "event": "weave", "result": WEAVE},
        )
        self.env["TRICK_CALLER_ROLE"] = "owner"
        for _ in range(2):
            self.assertEqual(
                self.run_handler("QUERY", "receipt", request_id="private"),
                {"ok": True, "revision": 19, "found": True, "event": "story_choice", "result": ack},
            )
            self.assertEqual(self.run_handler("QUERY", "workshop"), RESUME)
            self.assertEqual(self.run_handler("QUERY", "overview"), {"ok": True, "count": 1})

    def test_preferences_replies(self) -> None:
        missing = PREFERENCES.copy()
        del missing["keys"]
        self.assertEqual(
            self.run_handler("EVENT", "preferences", **missing),
            {"ok": False, "error": "Missing keys."},
        )
        for _ in range(2):
            self.assertEqual(self.run_handler("EVENT", "preferences", **PREFERENCES), QUIET)
        for update, error in (
            ({"request_id": ""}, "A request ID is required."),
            ({"keys": "WLGV"}, "This request was already used for a different action."),
            ({"request_id": "new"}, "The Workshop changed. Review it and try again."),
            (
                {"request_id": "new", "revision": 1, "scale": 1},
                "Check the volume, text size and shortcut keys.",
            ),
            (
                {"request_id": "new", "revision": 1, "keys": "WWGV"},
                "Two actions cannot use the same key.",
            ),
        ):
            self.assertEqual(
                self.run_handler("EVENT", "preferences", **{**PREFERENCES, **update}),
                {"ok": False, "error": error},
            )
        subprocess.run(["bash", ROOT / "install.sh"], env=self.env, check=True, timeout=30)
        self.assertEqual(
            self.run_handler("QUERY", "workshop"),
            {**OPENING, "settings": QUIET["settings"], "revision": 1},
        )

    def test_preferences_receipt_failure_rolls_back(self) -> None:
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "preferences", **PREFERENCES),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), OPENING)
        self.assertEqual(self.run_handler("EVENT", "preferences", **PREFERENCES), QUIET)

    def test_book_field_errors_and_unknown_entries(self) -> None:
        missing = "That celebration is not in the Book of Years."
        for params, message in (
            ({}, "Missing entry."),
            ({"entry": ""}, "entry must be a whole number."),
            ({"entry": "1.5"}, "entry must be a whole number."),
            ({"entry": "-1"}, missing),
            ({"entry": "1"}, missing),
            ({"entry": "9223372036854775808"}, missing),
        ):
            with self.subTest(params=params):
                self.assertEqual(
                    self.run_handler("QUERY", "book", **params), {"ok": False, "error": message}
                )
        self.assertEqual(self.run_handler("QUERY", "workshop"), OPENING)

    def test_book_survives_replacement(self) -> None:
        saved_book(self.data)
        self.env["TRICK_CALLER_ROLE"] = "guest"
        for _ in range(2):
            index = self.run_handler("QUERY", "book", entry="0")
            self.assertEqual([row["id"] for row in index["entries"]], [4, 1])
            for page in BOOK:
                self.assertEqual(
                    self.run_handler("QUERY", "book", entry=str(page["id"])),
                    {"ok": True, "revision": 19, "entry": page, "entries": []},
                )
            self.assertEqual(self.run_handler("QUERY", "workshop"), {**RESUME, "bookCount": 2})

    def test_new_game_replies(self) -> None:
        self.assertEqual(
            self.run_handler("EVENT", "new_game", request_id="x", revision=0),
            {"ok": False, "error": "Missing replace."},
        )
        self.assertEqual(self.run_handler("EVENT", "new_game", **START), FIRST)
        for update, error in (
            ({"request_id": ""}, "A request ID is required."),
            ({"replace": "true"}, "replace must be true or false."),
            ({"replace": True}, "This request was already used for a different action."),
            (
                {"request_id": "stale", "replace": True},
                "The Workshop changed. Review it and try again.",
            ),
            (
                {"request_id": "unsafe", "revision": 1},
                "Confirm before replacing your current world.",
            ),
        ):
            self.assertEqual(
                self.run_handler("EVENT", "new_game", **{**START, **update}),
                {"ok": False, "error": error},
            )
        request = {"request_id": "reset", "revision": 1, "replace": True}
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "new_game", **request),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop")["summary"], FIRST["summary"])
        self.run_handler("EVENT", "new_game", **request)  # Reply lost after commit.
        expected = {
            **FIRST,
            "request_id": "reset",
            "revision": 2,
            "run": 2,
            "summary": {**FIRST["summary"], "run": 2},
        }
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="reset"),
            {"ok": True, "revision": 2, "found": True, "event": "new_game", "result": expected},
        )
        self.assertEqual(self.run_handler("EVENT", "new_game", **request), expected)
        self.assertEqual(self.run_handler("EVENT", "new_game", **START), FIRST)
        self.assertEqual(self.run_handler("QUERY", "workshop")["summary"], expected["summary"])

    def test_repair_loom_replies(self) -> None:
        cases: list[tuple[dict[str, object], str]] = [
            ({}, "Missing request_id."),
            ({"request_id": 1}, "request_id must be text."),
            ({"request_id": "x"}, "Missing revision."),
            ({"request_id": "x", "revision": True}, "revision must be a whole number."),
            ({"request_id": " ", "revision": 1}, "A request ID is required."),
            ({"request_id": "x", "revision": 0}, "Start or continue a world first."),
        ]
        for fields, message in cases:
            self.assertEqual(
                self.run_handler("EVENT", "repair_loom", **fields), {"ok": False, "error": message}
            )

        self.run_handler("EVENT", "new_game", **START)
        before = self.run_handler("QUERY", "workshop")
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "repair_loom", **MEND),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="mend")["found"])
        self.assertEqual(self.run_handler("EVENT", "repair_loom", **MEND), MENDED)
        after = self.run_handler("QUERY", "workshop")
        self.assertEqual(after["letters"], [MENDED["letter"]])
        for request_id, revision, message in [
            ("mend", 0, "This request was already used for a different action."),
            ("other", 1, "The Workshop changed. Review it and try again."),
            ("other", 2, "That step is already complete or unavailable."),
        ]:
            self.assertEqual(
                self.run_handler("EVENT", "repair_loom", request_id=request_id, revision=revision),
                {"ok": False, "error": message},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), after)
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="mend"),
            {"ok": True, "revision": 2, "found": True, "event": "repair_loom", "result": MENDED},
        )
        self.assertEqual(self.run_handler("EVENT", "repair_loom", **MEND), MENDED)

    def test_commission_replies(self) -> None:
        self.assertEqual(
            self.run_handler("QUERY", "commission"), {"ok": False, "error": "Missing order."}
        )
        self.assertEqual(
            self.run_handler("QUERY", "commission", order="1ORI"),
            {"ok": False, "error": "Start or continue a world first."},
        )
        self.run_handler("EVENT", "new_game", **START)
        self.run_handler("EVENT", "repair_loom", **MEND)
        before = self.run_handler("QUERY", "workshop")
        for order in ("", "1ori", " 1ORI", "2ROW"):
            self.assertEqual(
                self.run_handler("QUERY", "commission", order=order),
                {"ok": False, "error": "That Commission is unavailable."},
            )
        for _ in range(2):
            self.assertEqual(self.run_handler("QUERY", "commission", order="1ORI"), ORION)
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertEqual(self.run_handler("QUERY", "overview"), {"ok": True, "count": 0})

    def test_ask_clue_replies(self) -> None:
        def ask(**fields: object) -> dict[str, Any]:
            return self.run_handler("EVENT", "ask_clue", **{**ASK, **fields})

        for fields, error in (
            ({"order": 1}, "order must be text."),
            ({"revision": False}, "revision must be a whole number."),
            ({"revision": 0}, "Start or continue a world first."),
            ({"request_id": ""}, "A request ID is required."),
        ):
            self.assertEqual(ask(**fields), {"ok": False, "error": error})
        self.run_handler("EVENT", "new_game", **START)
        self.assertEqual(
            ask(revision=1), {"ok": False, "error": "That part of the Workshop is still locked."}
        )
        self.run_handler("EVENT", "repair_loom", **MEND)
        before = self.run_handler("QUERY", "workshop")
        self.assertEqual(ask(order=""), {"ok": False, "error": "That Commission is unavailable."})
        with interrupt_receipt(self.data):
            self.assertEqual(ask(), {"ok": False, "error": "Something went wrong. Try again."})
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="sky")["found"])
        self.assertEqual(ask(), ASKED)
        self.assertEqual(
            ask(request_id="old"),
            {"ok": False, "error": "The Workshop changed. Review it and try again."},
        )
        self.assertEqual(
            ask(order="other"),
            {"ok": False, "error": "This request was already used for a different action."},
        )
        self.assertEqual(
            ask(revision=3, request_id="repeat"), {**ASKED, "revision": 4, "request_id": "repeat"}
        )
        self.assertEqual(ask(), ASKED)
        self.assertEqual(
            self.run_handler("QUERY", "commission", order="1ORI"),
            {**ORION, "revision": 4, "letter": ASKED["letter"]},
        )
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="sky"),
            {"ok": True, "revision": 4, "found": True, "event": "ask_clue", "result": ASKED},
        )

    def test_ask_clue_checks_phase_before_status_and_preserves_the_accepted_letter(self) -> None:
        self.run_handler("EVENT", "new_game", **START)
        self.run_handler("EVENT", "repair_loom", **MEND)
        with sqlite3.connect(self.data / "data.db", isolation_level=None) as conn:
            conn.execute("UPDATE worlds SET phase='night'")
            conn.execute("UPDATE commissions SET status='crafted'")
            self.assertEqual(
                self.run_handler("EVENT", "ask_clue", **ASK),
                {"ok": False, "error": "You cannot do that in this part of the day."},
            )
            conn.execute("UPDATE worlds SET phase='morning'")
            self.assertEqual(
                self.run_handler("EVENT", "ask_clue", **ASK),
                {"ok": False, "error": "That step is already complete or unavailable."},
            )
            conn.execute("UPDATE commissions SET status='accepted'")
        self.assertEqual(
            self.run_handler("EVENT", "ask_clue", **ASK),
            {**ASKED, "letter": {**ASKED["letter"], "status": "accepted"}},
        )

    def test_decide_replies(self) -> None:
        def decide(**fields: object) -> dict[str, Any]:
            return self.run_handler("EVENT", "decide", **{**ACCEPT, **fields})

        for key in ACCEPT:
            payload = {k: v for k, v in ACCEPT.items() if k != key}
            self.assertEqual(
                self.run_handler("EVENT", "decide", **payload),
                {"ok": False, "error": f"Missing {key}."},
            )
        cases: list[tuple[dict[str, object], str]] = [
            ({"choice": False}, "choice must be text."),
            ({"order": 1}, "order must be text."),
            ({"revision": 0}, "Start or continue a world first."),
        ]
        for fields, message in cases:
            self.assertEqual(decide(**fields), {"ok": False, "error": message})
        self.run_handler("EVENT", "new_game", **START)
        self.assertEqual(
            decide(revision=1), {"ok": False, "error": "That part of the Workshop is still locked."}
        )
        self.run_handler("EVENT", "repair_loom", **MEND)
        before = self.run_handler("QUERY", "workshop")
        with interrupt_receipt(self.data):
            self.assertEqual(decide(), {"ok": False, "error": "Something went wrong. Try again."})
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="accept-orion")["found"])
        self.assertEqual(
            decide(choice="decline"), {"ok": False, "error": "Finish Orion's lesson first."}
        )
        self.assertEqual(decide(), ACCEPTED)
        after = self.run_handler("QUERY", "workshop")
        self.assertEqual(after["letters"], [ACCEPTED["letter"]])
        self.assertEqual(
            decide(choice="decline"),
            {"ok": False, "error": "This request was already used for a different action."},
        )
        self.assertEqual(
            decide(request_id="stale"),
            {"ok": False, "error": "The Workshop changed. Review it and try again."},
        )
        self.assertEqual(
            decide(request_id="repeat", revision=3),
            {"ok": False, "error": "That step is already complete or unavailable."},
        )
        self.assertEqual(self.run_handler("QUERY", "workshop"), after)
        self.run_handler("EVENT", "preferences", **{**PREFERENCES, "revision": 3})
        self.assertEqual(decide(), ACCEPTED)
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="accept-orion"),
            {"ok": True, "revision": 4, "found": True, "event": "decide", "result": ACCEPTED},
        )

    def test_decline_without_a_clue_can_be_recovered_after_the_offer_closes(self) -> None:
        self.run_handler("EVENT", "new_game", **START)
        self.run_handler("EVENT", "repair_loom", **MEND)
        with sqlite3.connect(self.data / "data.db") as conn:
            conn.executescript("""
                UPDATE worlds SET day=2;
                UPDATE commissions SET status='resolved';
                UPDATE visitors SET trust=15 WHERE visitor='ELA';
                INSERT INTO commissions(run,id,visitor,due_day,status,late)
                  VALUES (1,'2ELA','ELA',2,'available',0);
            """)
        conn.close()
        before = self.run_handler("QUERY", "workshop")
        fields = {**ACCEPT, "order": "2ELA", "choice": "decline", "request_id": "decline-elara"}
        expected = {
            **ACCEPTED,
            "request_id": "decline-elara",
            "summary": {**MENDED["summary"], "day": 2},
            "letter": {
                **MENDED["letter"],
                "id": "2ELA",
                "visitor": "ELA",
                "tier": "P",
                "fee": 100,
                "request": "A color never painted",
                "dueDay": 2,
                "status": "declined",
                "trust": 15,
            },
            "placesLeft": 3,
        }
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "decide", **fields),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertEqual(self.run_handler("EVENT", "decide", **fields), expected)
        self.assertEqual(
            self.run_handler("QUERY", "commission", order="2ELA"),
            {"ok": False, "error": "That Commission is unavailable."},
        )
        self.assertEqual(self.run_handler("EVENT", "decide", **fields), expected)
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="decline-elara")["result"], expected
        )

    def test_supplies_replies(self) -> None:
        self.assertEqual(
            self.run_handler("QUERY", "supplies"),
            {"ok": False, "error": "Start or continue a world first."},
        )
        self.run_handler("EVENT", "new_game", **START)
        independent_dawn(self.data)
        before = self.run_handler("QUERY", "workshop")
        self.assertTrue(before["ok"])
        reply = self.run_handler("QUERY", "supplies")
        self.assertEqual(
            reply.keys(),
            {
                "ok",
                "revision",
                "items",
                "stock",
                "routes",
                "bundleAvailable",
                "barterAvailable",
                "reserve",
            },
        )
        self.assertTrue(reply["ok"])
        self.assertEqual(reply["revision"], 1)
        self.assertEqual(reply["routes"], ROUTES)
        self.assertTrue(reply["barterAvailable"])
        self.assertFalse(reply["bundleAvailable"])
        self.assertEqual(reply["reserve"], [])
        regular = {i["id"]: i["price"] for i in reply["items"] if i["price"] is not None}
        self.assertEqual(
            regular,
            {
                "MOO": 8,
                "MEL": 12,
                "ORC": 15,
                "OCE": 10,
                "STA": 18,
                "PEA": 9,
                "DUS": 20,
                "LAU": 7,
                "IDE": 16,
                "BUD": 6,
                "INK": 11,
                "BEL": 13,
                "SHA": 14,
                "SUN": 9,
                "MOS": 8,
                "KEY": 17,
                "RAI": 8,
                "COI": 10,
                "FOG": 12,
                "KTE": 12,
            },
        )
        pearl = next(i for i in reply["items"] if i["id"] == "PEA")
        self.assertEqual(
            pearl["sources"],
            [
                {"id": "stall", "status": "open"},
                {"id": "sea", "status": "lowAP"},
                {"id": "bundle", "status": "needsZeroGold"},
            ],
        )
        self.assertEqual(self.run_handler("QUERY", "supplies"), reply)
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)

    def test_preview_replies(self) -> None:
        preview = {"order": "2ROW", "slots": "MOO,OCE,ORC,MEL,STA"}
        self.assertEqual(
            self.run_handler("QUERY", "preview", **preview),
            {"ok": False, "error": "Start or continue a world first."},
        )
        self.run_handler("EVENT", "new_game", **START)
        rowan_morning(self.data)

        def snapshot() -> list[dict[str, Any]]:
            return [
                self.run_handler("QUERY", name) for name in ("workshop", "supplies", "overview")
            ]

        before = snapshot()
        for params, message in [
            ({}, "Missing order."),
            ({"order": ""}, "Missing slots."),
            ({"order": "2row", "slots": ""}, "That Commission is unavailable."),
            (
                {"order": "", "slots": "?"},
                "Choose five valid slots, using a blank for an empty one.",
            ),
        ]:
            self.assertEqual(
                self.run_handler("QUERY", "preview", **params), {"ok": False, "error": message}
            )
        reply = self.run_handler("QUERY", "preview", **preview)
        self.assertEqual((reply["revision"], reply["match"], reply["payout"]), (1, 88, 138))
        self.assertEqual(reply["reactions"][1], {"left": 4})
        self.assertEqual(self.run_handler("QUERY", "preview", **preview), reply)
        self.assertEqual(snapshot(), before)

    def test_preview_saved_draft(self) -> None:
        self.run_handler("QUERY", "workshop")
        saved_workshop(self.data)
        reply = self.run_handler("QUERY", "preview", order="1ORI", slots="MEL,MOO,LAU,-,-")
        self.assertEqual(reply, json.loads((ROOT / "tests/preview.json").read_text()))
        self.assertEqual(self.run_handler("QUERY", "workshop"), RESUME)

    def test_save_draft_replies(self) -> None:
        self.run_handler("EVENT", "new_game", **START)
        self.run_handler("EVENT", "repair_loom", **MEND)
        self.run_handler("EVENT", "decide", **ACCEPT)
        fields = {"request_id": "midway", "revision": 3, **RESUME["draft"]}
        before = self.run_handler("QUERY", "workshop")
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "save_draft", **fields),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        result = {
            "ok": True,
            "request_id": "midway",
            "revision": 4,
            "draft": RESUME["draft"],
            "summary": ACCEPTED["summary"],
            "changes": ACCEPTED["changes"],
        }
        for _ in range(2):
            self.assertEqual(self.run_handler("EVENT", "save_draft", **fields), result)
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="midway"),
            {"ok": True, "found": True, "event": "save_draft", "revision": 4, "result": result},
        )
        for changes, message in [
            ({"slots": ""}, "This request was already used for a different action."),
            ({"request_id": "later"}, "The Workshop changed. Review it and try again."),
        ]:
            self.assertEqual(
                self.run_handler("EVENT", "save_draft", **{**fields, **changes}),
                {"ok": False, "error": message},
            )
        self.assertEqual(
            self.run_handler("QUERY", "workshop"),
            {**before, "revision": 4, "draft": RESUME["draft"]},
        )

    def test_weave_replies(self) -> None:
        for event, payload in (("new_game", START), ("repair_loom", MEND), ("decide", ACCEPT)):
            self.run_handler("EVENT", event, **payload)
        slots = WEAVE["dream"]["slots"]
        self.run_handler(
            "EVENT",
            "save_draft",
            request_id="review",
            revision=3,
            **{**RESUME["draft"], "slots": slots},
        )
        intent = {"request_id": "Weave-7", "revision": 4, "order": "1ORI", "slots": slots}
        before = self.run_handler("QUERY", "workshop")
        vault = self.run_handler("QUERY", "supplies")
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "weave", **intent),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertEqual(self.run_handler("QUERY", "supplies"), vault)
        self.assertEqual(self.run_handler("QUERY", "overview")["count"], 0)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="Weave-7")["found"])

        expected = {
            **WEAVE,
            "revision": 5,
            "dream": {**WEAVE["dream"], "id": 1},
            "letter": {**WEAVE["letter"], "dream": 1},
        }
        self.run_handler("EVENT", "weave", **intent)  # Lose the first reply.
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="Weave-7"),
            {"ok": True, "revision": 5, "found": True, "event": "weave", "result": expected},
        )
        self.assertEqual(self.run_handler("EVENT", "weave", **intent), expected)
        for change, message in [
            ({"slots": "?"}, "This request was already used for a different action."),
            ({"request_id": "late"}, "The Workshop changed. Review it and try again."),
        ]:
            self.assertEqual(
                self.run_handler("EVENT", "weave", **{**intent, **change}),
                {"ok": False, "error": message},
            )
        self.assertEqual(self.run_handler("QUERY", "overview")["count"], 1)
        self.assertEqual(
            self.run_handler("QUERY", "commission", order="1ORI")["dream"], expected["dream"]
        )
        save = self.run_handler("QUERY", "workshop")
        self.assertEqual(save["summary"], expected["summary"])
        self.assertEqual(
            save["draft"], {"scene": "17", "selection": "", "order": None, "slots": "", "tree": ""}
        )
        stock = self.run_handler("QUERY", "supplies")["stock"]
        self.assertEqual(
            {row["item"]: row["quantity"] for row in stock if row["quantity"]},
            {"MEL": 1, "MOO": 1, "LAU": 1, "OCE": 1, "PEA": 1, "BUD": 2},
        )

    def test_phase_replies(self) -> None:
        def phase(**changes: object) -> dict[str, Any]:
            fields = {"request_id": "begin", "revision": 4, "to": "night"}
            return self.run_handler("EVENT", "phase", **{**fields, **changes})

        for fields, message in (
            ({"to": 3}, "to must be text."),
            ({"request_id": " "}, "A request ID is required."),
            ({}, "The Workshop changed. Review it and try again."),
            ({"revision": 0}, "Start or continue a world first."),
        ):
            self.assertEqual(phase(**fields), {"ok": False, "error": message})
        self.run_handler("EVENT", "new_game", **START)
        self.assertEqual(
            phase(revision=1), {"ok": False, "error": "That part of the Workshop is still locked."}
        )
        self.run_handler("EVENT", "repair_loom", **MEND)
        self.run_handler("EVENT", "decide", **ACCEPT)
        self.assertEqual(phase(revision=3), {"ok": False, "error": "Finish Orion's lesson first."})
        self.run_handler(
            "EVENT",
            "weave",
            request_id="woven",
            revision=3,
            order="1ORI",
            slots=WEAVE["dream"]["slots"],
        )
        before = self.run_handler("QUERY", "workshop")
        with interrupt_receipt(self.data):
            self.assertEqual(phase(), {"ok": False, "error": "Something went wrong. Try again."})
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="begin")["found"])
        self.assertEqual(phase(), FIRST_NIGHT)
        self.assertEqual(
            phase(to="afternoon"),
            {"ok": False, "error": "This request was already used for a different action."},
        )
        self.assertEqual(
            phase(request_id="late"),
            {"ok": False, "error": "The Workshop changed. Review it and try again."},
        )
        self.assertEqual(
            phase(request_id="again", revision=5),
            {"ok": False, "error": "You cannot do that in this part of the day."},
        )
        self.assertEqual(
            phase(request_id="back", revision=5, to="afternoon")["summary"], WEAVE["summary"]
        )
        self.assertEqual(phase(), FIRST_NIGHT)
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="begin"),
            {"ok": True, "revision": 6, "found": True, "event": "phase", "result": FIRST_NIGHT},
        )
        self.assertEqual(self.run_handler("QUERY", "workshop"), {**before, "revision": 6})

    def test_deliver_replies(self) -> None:
        intent = {"request_id": "pay", "revision": 5, "order": "1ORI"}

        def pay(**changes: object) -> dict[str, Any]:
            return self.run_handler("EVENT", "deliver", **{**intent, **changes})

        invalid: list[tuple[dict[str, object], str]] = [
            ({"request_id": " "}, "A request ID is required."),
            ({}, "The Workshop changed. Review it and try again."),
            ({"revision": 0}, "Start or continue a world first."),
        ]
        for change, error in invalid:
            self.assertEqual(pay(**change), {"ok": False, "error": error})
        self.run_handler("EVENT", "new_game", **START)
        self.assertEqual(pay(revision=1)["error"], "That part of the Workshop is still locked.")
        self.run_handler("EVENT", "repair_loom", **MEND)
        self.assertEqual(
            pay(revision=2, order="bad")["error"], "You cannot do that in this part of the day."
        )
        self.run_handler("EVENT", "decide", **ACCEPT)
        self.run_handler(
            "EVENT",
            "weave",
            request_id="weave",
            revision=3,
            order="1ORI",
            slots=WEAVE["dream"]["slots"],
        )
        self.run_handler("EVENT", "phase", request_id="night", revision=4, to="night")
        before = self.run_handler("QUERY", "workshop")
        self.assertEqual(pay(order="ori")["error"], "That Commission is unavailable.")
        with interrupt_receipt(self.data):
            self.assertEqual(pay(), {"ok": False, "error": "Something went wrong. Try again."})
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        self.assertFalse(self.run_handler("QUERY", "receipt", request_id="pay")["found"])
        pay()  # Lost reply.
        expected = {
            "ok": True,
            "revision": 6,
            "request_id": "pay",
            "summary": {**WEAVE["summary"], "phase": "night", "gold": 219},
            "changes": {**MENDED["changes"], "discoveries": [], "gold": 99, "trust": 8},
            "letter": {
                **WEAVE["letter"],
                "dream": 1,
                "status": "delivered",
                "payout": 99,
                "trust": 8,
            },
            "payout": 99,
            "influenceDelta": [0, 0, 0, 0, 92, 0],
        }
        self.assertEqual(
            self.run_handler("QUERY", "receipt", request_id="pay"),
            {"ok": True, "revision": 6, "found": True, "event": "deliver", "result": expected},
        )
        self.assertEqual(pay(), expected)
        for fields, error in (
            ({"order": "other"}, "This request was already used for a different action."),
            ({"request_id": "stale"}, "The Workshop changed. Review it and try again."),
            (
                {"request_id": "again", "revision": 6},
                "That step is already complete or unavailable.",
            ),
        ):
            self.assertEqual(pay(**fields), {"ok": False, "error": error})
        self.assertEqual(self.run_handler("QUERY", "workshop")["summary"], expected["summary"])

    def test_ledger_replies(self) -> None:
        for fields, message in (
            ({}, "Missing day."),
            ({"day": "1.5"}, "day must be a whole number."),
            ({"day": "1"}, "Start or continue a world first."),
        ):
            self.assertEqual(
                self.run_handler("QUERY", "ledger", **fields), {"ok": False, "error": message}
            )
        for event, payload in (("new_game", START), ("repair_loom", MEND), ("decide", ACCEPT)):
            self.assertTrue(self.run_handler("EVENT", event, **payload)["ok"])
        before = self.run_handler("QUERY", "workshop")
        self.assertEqual(
            self.run_handler("QUERY", "ledger", day="2"),
            {"ok": False, "error": "Choose a day you have reached."},
        )
        expected = {
            "ok": True,
            "revision": 3,
            "opening": 120,
            "closing": 120,
            "lines": [
                {
                    "kind": "Start",
                    "source": "new_game",
                    "gold": 0,
                    "ap": 6,
                    "stock": FIRST["changes"]["stock"],
                }
            ],
            "revenue": 0,
            "purchases": 0,
            "overhead": 0,
            "waived": 5,
            "warnings": ["1ORI"],
            "closed": False,
            "outstanding": [{**ACCEPTED["letter"], "onTimeFee": 70, "lateFee": 63}],
        }
        for day in ("1", "\N{ARABIC-INDIC DIGIT ONE}"):
            self.assertEqual(self.run_handler("QUERY", "ledger", day=day), expected)
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)

    def test_end_day_replies(self) -> None:
        self.assertEqual(
            self.run_handler("EVENT", "end_day", request_id="first", revision=0, accept_late=False),
            {"ok": False, "error": "Start or continue a world first."},
        )
        self.run_handler("EVENT", "new_game", **START)
        self.assertEqual(
            self.run_handler(
                "EVENT", "end_day", request_id="locked", revision=1, accept_late=False
            ),
            {"ok": False, "error": "That part of the Workshop is still locked."},
        )
        independent_dawn(self.data)
        intent = {"request_id": "night", "revision": 1, "accept_late": False}
        self.assertEqual(
            self.run_handler("EVENT", "end_day", **intent),
            {"ok": False, "error": "You cannot do that in this part of the day."},
        )
        self.run_handler("EVENT", "phase", request_id="afternoon", revision=1, to="afternoon")
        self.run_handler("EVENT", "phase", request_id="night-three", revision=2, to="night")
        intent["revision"] = 3
        before = self.run_handler("QUERY", "workshop")
        with interrupt_receipt(self.data):
            self.assertEqual(
                self.run_handler("EVENT", "end_day", **intent),
                {"ok": False, "error": "Something went wrong. Try again."},
            )
        self.assertEqual(self.run_handler("QUERY", "workshop"), before)
        result = self.run_handler("EVENT", "end_day", **intent)
        self.assertEqual(
            result["changes"], {"ap": 5, "gold": -5, "stock": [], "discoveries": [], "trust": 0}
        )
        self.assertEqual(result["balance"], 115)
        self.assertEqual(self.run_handler("EVENT", "end_day", **intent), result)
        self.assertEqual(
            self.run_handler("EVENT", "end_day", **{**intent, "request_id": "again"}),
            {"ok": False, "error": "The Workshop changed. Review it and try again."},
        )

    # pana:tests (npm run trick:add inserts handler tests above this line)


class Manifest(unittest.TestCase):
    """What validate_trick and the installer check (docs/testing.md §2)."""

    def test_required_fields_and_folder_name(self) -> None:
        for key in ("id", "name", "version", "entrypoint"):
            self.assertIn(key, MANIFEST)
        self.assertEqual(MANIFEST["id"], ROOT.name.removesuffix(".beta"))
        self.assertTrue((ROOT / MANIFEST["entrypoint"]).is_file(), "run npm run trick:build")

    def test_scripts_exist_and_are_executable(self) -> None:
        handlers = [
            s["handler"] for k in ("events", "queries") for s in MANIFEST.get(k, {}).values()
        ]
        for path in [*handlers, "install.sh", "uninstall.sh"]:
            self.assertTrue(os.access(ROOT / path, os.X_OK), f"{path} missing or not executable")

    def test_schema_types(self) -> None:
        for name, ev in MANIFEST.get("events", {}).items():
            for field, kind in ev.get("schema", {}).items():
                self.assertIn(kind, TYPES, f"{name}.{field}")
        for name, q in MANIFEST.get("queries", {}).items():
            for field, kind in q.get("params", {}).items():
                self.assertEqual(kind, "string", f"query param {name}.{field} arrives as a string")


if __name__ == "__main__":
    unittest.main()
