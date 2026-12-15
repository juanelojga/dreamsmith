"""Inputs for states that the Trick cannot create yet."""

import json
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from pathlib import Path

OPENING = json.loads((Path(__file__).parents[1] / "opening.json").read_text())
FIRST = json.loads((Path(__file__).parents[1] / "new-game.json").read_text())
START = {"request_id": "first", "revision": 0, "replace": False}
ACCEPT = {"request_id": "accept-orion", "revision": 2, "order": "1ORI", "choice": "accept"}
ACCEPTED = json.loads((Path(__file__).parents[1] / "decide.json").read_text())
MEND = {"request_id": "mend", "revision": 1}
ORION = json.loads((Path(__file__).parents[1] / "commission.json").read_text())
MENDED = json.loads((Path(__file__).parents[1] / "repair-loom.json").read_text())
ASK = {"request_id": "sky", "revision": 2, "order": "1ORI"}
ASKED = {
    **MENDED,
    "request_id": "sky",
    "revision": 3,
    "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
    "letter": {**ORION["letter"], "clue": "Let the sky hold still."},
}
RESUME = json.loads((Path(__file__).parents[1] / "resume.json").read_text())
QUIET = json.loads((Path(__file__).parents[1] / "preferences.json").read_text())
PREFERENCES = {"request_id": "quiet", "revision": 0, **QUIET["settings"]}


def saved_workshop(data: Path, version: str = "1") -> None:
    with sqlite3.connect(data / "data.db") as conn:
        conn.executescript("""
            PRAGMA foreign_keys = ON;
            INSERT INTO worlds VALUES (1,'1',1,'replaced',4,2,'night',42,1,1,1);
            INSERT INTO years VALUES (1,1,1,'Harmony','Growth','{}',1);
            INSERT INTO visitors VALUES (1,'ORI',60,1,NULL,NULL);
            INSERT INTO commissions VALUES (1,'1ORI','ORI',1,'resolved',0,1,99,'Old reply');
            INSERT INTO recipes VALUES (1,1,'MEL,MOO,LAU,OCE,PEA',0);
            INSERT INTO dreams VALUES (7,1,'1ORI',1,'[99,45,52,35,27,10,100]',92,1);
        """)
        conn.execute(
            "INSERT INTO worlds VALUES (2,?,2,'active',1,1,'morning',120,6,1,0)", (version,)
        )
        conn.executescript("""
            UPDATE profile SET current_run=2, revision=19,
              settings=json_set(settings,'$.scale',125);
            INSERT INTO days VALUES (2,1,120,0,NULL,NULL,NULL,0);
            INSERT INTO cycles VALUES (2,1,1,0,'[]','[0,0,0,0,0,0]','locked',0);
            INSERT INTO town VALUES (2,0,0,0,0,0,'[]','{}','[]','{}');
            INSERT INTO visitors VALUES (2,'ORI',0,1,NULL,NULL);
            INSERT INTO commissions VALUES (2,'1ORI','ORI',1,'accepted',0,NULL,NULL,NULL);
            INSERT INTO drafts VALUES (2,'17','MOO','1ORI','MEL,MOO,LAU,-,-','');
        """)
    conn.close()


WEAVE = json.loads((Path(__file__).parents[1] / "weave.json").read_text())

FIRST_NIGHT = {
    "ok": True,
    "request_id": "begin",
    "revision": 5,
    "summary": {**WEAVE["summary"], "phase": "night"},
    "outstanding": [{**WEAVE["letter"], "dream": 1}],
    "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
}


def saved_receipt(data: Path, event: str, result: dict[str, object]) -> None:
    with sqlite3.connect(data / "data.db") as conn:
        conn.execute(
            "INSERT INTO receipts VALUES (?,?,NULL,?,?)",
            (result["request_id"], event, json.dumps(result), result["revision"]),
        )


BOOK = json.loads((Path(__file__).parents[1] / "book.json").read_text())


def saved_book(data: Path) -> None:
    saved_workshop(data)
    with sqlite3.connect(data / "data.db") as conn:
        conn.execute("DELETE FROM years")
        for page in BOOK:
            header = ("id", "run", "cycle", "destiny", "emphasis")
            snapshot = {k: v for k, v in page.items() if k not in header}
            # Unrelated fields must never escape, even inside a recorded object.
            snapshot["privateContext"] = "private"
            snapshot["ledger"] = [{**day, "generated": "private"} for day in page["ledger"]]
            conn.execute(
                "INSERT INTO years VALUES (?,?,?,?,?,?,1)",
                (*(page[k] for k in header), json.dumps(snapshot)),
            )
    conn.close()


@contextmanager
def interrupt_receipt(data: Path) -> Iterator[None]:
    with closing(sqlite3.connect(data / "data.db")) as conn:
        conn.execute("""CREATE TRIGGER interrupt BEFORE INSERT ON receipts
            BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END""")
        try:
            yield
        finally:
            conn.execute("DROP TRIGGER interrupt")


ROUTES = json.loads((Path(__file__).parents[1] / "routes.json").read_text())


def independent_dawn(data: Path) -> None:
    """One AP left after earlier trips. Reject even hidden changes to visit counts."""
    with closing(sqlite3.connect(data / "data.db")) as conn:
        conn.executescript("""
            UPDATE worlds SET day=3, ap=1, repaired=1, market_open=1 WHERE id=1;
            UPDATE days SET closed=1, bundle_claimed=1 WHERE run=1;
            INSERT INTO days VALUES (1,3,120,0,NULL,NULL,NULL,0);
            INSERT INTO visits VALUES (1,'sea',2);
            CREATE TRIGGER no_trip BEFORE UPDATE ON visits
                BEGIN SELECT RAISE(ABORT, 'Paid trip'); END;
            CREATE TRIGGER no_route BEFORE INSERT ON visits
                BEGIN SELECT RAISE(ABORT, 'New route'); END;
            CREATE TRIGGER no_reset BEFORE DELETE ON visits
                BEGIN SELECT RAISE(ABORT, 'Reset'); END;
        """)


def rowan_morning(data: Path) -> None:
    independent_dawn(data)
    with closing(sqlite3.connect(data / "data.db")) as conn:
        conn.executescript("""
            INSERT INTO commissions VALUES (1,'2ROW','ROW',3,'accepted',0,NULL,NULL,NULL);
            INSERT INTO commissions VALUES (1,'3MER','MER',3,'accepted',0,NULL,NULL,NULL);
            INSERT INTO commissions VALUES
                (1,'1ORI','ORI',1,'resolved',0,1,99,'I counted a new star.');
            INSERT INTO discoveries VALUES (1,'R01',2,'weave');
            INSERT OR REPLACE INTO stock VALUES
                (1,'ORC',1),(1,'STA',1),(1,'IDE',1),(1,'INK',1),(1,'DUS',1);
            CREATE TRIGGER no_discovery BEFORE INSERT ON discoveries
                BEGIN SELECT RAISE(ABORT, 'New discovery'); END;
        """)
