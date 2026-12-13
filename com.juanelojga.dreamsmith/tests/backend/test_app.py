"""Workshop queries against an isolated Pana data directory."""

import tempfile
import unittest

from app import MIGRATIONS, trick
from pana_trick import Trick


class WorkshopTest(unittest.TestCase):
    def test_overview_counts_woven_dreams(self) -> None:
        with tempfile.TemporaryDirectory() as data:
            db = Trick(MIGRATIONS, env={"TRICK_APP_SUPPORT": data})
            with db.db() as conn:
                conn.execute("INSERT INTO dreams DEFAULT VALUES")
                conn.execute("INSERT INTO dreams DEFAULT VALUES")

            for _ in range(2):
                self.assertEqual(trick.call("overview", app_support=data), {"ok": True, "count": 2})
