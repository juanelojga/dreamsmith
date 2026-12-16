"""Compare crafted Commissions with free previews before and after a missed deadline."""

import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from app import trick
from saves import START, independent_dawn


class DeliveryProjectionTest(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        trick.call("new_game", app_support=self.data, payload=START)
        independent_dawn(self.data)
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                UPDATE worlds SET phase='night';
                UPDATE visitors SET trust=94 WHERE visitor='KEE';
                UPDATE visitors SET trust=20 WHERE visitor='CLK';
                UPDATE visitors SET trust=2 WHERE visitor='MER';
                INSERT INTO commissions(run,id,visitor,due_day,status,late) VALUES
                    (1,'3KEE','KEE',3,'crafted',0),
                    (1,'3CLK','CLK',3,'crafted',0),
                    (1,'3MER','MER',3,'crafted',0);
                INSERT INTO recipes VALUES
                    (1,1,'MOO,MEL,IDE,DUS,LAU',0),
                    (2,1,'MOO,OCE,MEL,IDE,INK',0),
                    (3,1,'OCE,MEL,DUS,SUN,IDE',0);
                INSERT INTO dreams VALUES
                    (1,1,'3KEE',1,'[65,55,85,15,85,30,39]',85,3),
                    (2,1,'3CLK',2,'[57,65,50,82,94,35,50]',65,3),
                    (3,1,'3MER',3,'[42,65,82,55,70,25,17]',35,3);
            """)

    def mark_crafted_letters_late(self) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                UPDATE worlds SET day=5;
                UPDATE commissions SET late=1 WHERE status='crafted';
            """)

    def assert_projection(self, order: str, *, match: int, payout: int, trust_delta: int) -> None:
        result = trick.call("commission", app_support=self.data, params={"order": order})
        preview = trick.call(
            "preview",
            app_support=self.data,
            params={"order": order, "slots": result["dream"]["slots"]},
        )
        self.assertEqual((preview["match"], preview["payout"]), (match, payout))
        self.assertEqual((result["projectedPayout"], result["trustDelta"]), (payout, trust_delta))

    def test_luxury_rounds_only_after_the_late_factor(self) -> None:
        # 202.50 G becomes 182.25 G when late. Discounting 203 G would pay 183 G.
        self.assert_projection("3KEE", match=85, payout=203, trust_delta=6)
        self.mark_crafted_letters_late()
        self.assert_projection("3KEE", match=85, payout=182, trust_delta=6)

    def test_routine_rounds_just_below_half_down_when_late(self) -> None:
        # 80.50 G on time, 72.45 G late.
        self.assert_projection("3CLK", match=65, payout=81, trust_delta=0)
        self.mark_crafted_letters_late()
        self.assert_projection("3CLK", match=65, payout=72, trust_delta=0)

    def test_experimental_rounds_a_late_half_up_and_limits_trust_loss(self) -> None:
        # The Merchant accepts 17 stability. The late fee is exactly 76.50 G.
        self.assert_projection("3MER", match=35, payout=85, trust_delta=-2)
        self.mark_crafted_letters_late()
        self.assert_projection("3MER", match=35, payout=77, trust_delta=-2)

    def deliver(self, order: str, revision: int) -> dict[str, object]:
        return trick.call(
            "deliver",
            app_support=self.data,
            payload={
                "request_id": order,
                "revision": revision,
                "order": order,
            },
        )

    def test_two_paths_to_the_tree_never_repeat_gifts(self) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                UPDATE worlds SET market_open=0;
                UPDATE cycles SET deliveries=2;
                INSERT INTO commissions VALUES (1,'1ORI','ORI',1,'resolved',0,1,99,'First reply');
                INSERT INTO commissions VALUES (1,'2ORI','ORI',2,'resolved',0,2,99,'Second reply');
            """)
        keeper = self.deliver("3KEE", 1)
        self.assertEqual(keeper["influenceDelta"], [0, 0, 42.5, 85, 0, 0])
        self.assertEqual(
            keeper["changes"],
            {
                "gold": 203,
                "ap": 0,
                "trust": 6,
                "discoveries": [],
                "stock": [{"item": item, "quantity": 1} for item in ("SEC", "SEE", "PRO")],
            },
        )
        self.assertIn("rooted", trick.call("workshop", app_support=self.data)["unlocks"])
        clock = self.deliver("3CLK", 2)
        self.assertEqual(clock["influenceDelta"], [32.5, 0, 0, 0, 65, 0])
        self.assertEqual(
            clock["changes"], {"gold": 81, "ap": 0, "trust": 0, "discoveries": [], "stock": []}
        )
        merchant = self.deliver("3MER", 3)
        self.assertEqual(
            merchant["changes"],
            {
                "gold": 85,
                "ap": 0,
                "trust": -2,
                "discoveries": [],
                "stock": [{"item": "MID", "quantity": 1}],
            },
        )
        after = trick.call("workshop", app_support=self.data)
        self.assertIn("blooming", after["unlocks"])
        self.assertNotIn("rooted", after["unlocks"])
        self.assertEqual(after["influence"], [32.5, 0, 60, 85, 65, 35])
        self.assertEqual(len(trick.call("supplies", app_support=self.data)["reserve"]), 7)

    def test_tree_counts_distinct_routes_and_only_grants_each_gift_once(self) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn, conn:
            conn.execute("""UPDATE cycles SET routes='["sea","sea"]'""")
        self.assertTrue(self.deliver("3KEE", 1)["ok"])
        self.assertNotIn("rooted", trick.call("workshop", app_support=self.data)["unlocks"])
        with closing(sqlite3.connect(self.data / "data.db")) as conn, conn:
            conn.execute("""UPDATE cycles SET routes='["sea","forest"]'""")
        self.assertTrue(self.deliver("3CLK", 2)["ok"])
        self.assertIn("rooted", trick.call("workshop", app_support=self.data)["unlocks"])
        # Crossing the delivery threshold after visiting two routes gives no second grant.
        self.assertTrue(self.deliver("3MER", 3)["ok"])
        supply = trick.call("supplies", app_support=self.data)
        stock = {row["item"]: row["quantity"] for row in supply["stock"]}
        self.assertEqual([stock[item] for item in ("SEC", "SEE", "PRO", "MID")], [1, 1, 1, 0])

    def test_second_lifetime_delivery_opens_market_even_in_a_new_cycle(self) -> None:
        with closing(sqlite3.connect(self.data / "data.db")) as conn:
            conn.executescript("""
                UPDATE worlds SET market_open=0,cycle=2;
                UPDATE cycles SET cycle=2;
                INSERT INTO commissions VALUES (1,'1ORI','ORI',1,'resolved',0,1,99,'First reply');
            """)
        self.mark_crafted_letters_late()
        self.assertEqual(self.deliver("3MER", 1)["payout"], 77)
        self.assertIn("market", trick.call("workshop", app_support=self.data)["unlocks"])

    def test_three_replies_follow_the_delivery_queue_and_keep_the_original_close(self) -> None:
        self.enterContext(patch("app.time.time", return_value=1_800_000_000))
        for revision, order in enumerate(("3MER", "3CLK", "3KEE"), 1):
            self.assertTrue(self.deliver(order, revision)["ok"])
        result = trick.call(
            "end_day",
            app_support=self.data,
            payload={"request_id": "close", "revision": 4, "accept_late": False},
        )
        self.assertEqual([reply["visitor"] for reply in result["replies"]], ["MER", "CLK", "KEE"])
        self.assertEqual(result["changes"]["discoveries"], ["C06", "C02", "C07"])
        self.assertEqual(result["balance"], 484)
        morning = trick.call("workshop", app_support=self.data)
        self.assertEqual(
            {
                letter["visitor"]: letter.get("replyOrder")
                for letter in morning["letters"]
                if letter["status"] == "resolved"
            },
            {"MER": 1, "CLK": 2, "KEE": 3},
        )
        ledger = trick.call("ledger", app_support=self.data, params={"day": "3"})
        self.assertTrue(ledger["closed"])
        self.assertEqual(ledger["closing"], 484)
        self.assertEqual(
            [line["dream"] for line in ledger["lines"] if line["kind"] == "Delivery"], [3, 2, 1]
        )
