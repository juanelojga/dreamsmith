"""Compare crafted Commissions with free previews before and after a missed deadline."""

import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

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
