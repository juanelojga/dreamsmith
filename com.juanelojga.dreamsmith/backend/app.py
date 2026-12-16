"""Dreamsmith workshop handlers."""

import json
import sqlite3
import time
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pana_trick import GENERIC_ERROR, Fail, Result, Trick

MIGRATIONS = [
    "CREATE TABLE dreams(id INTEGER PRIMARY KEY)",
    """
    CREATE TABLE worlds(
      id INTEGER PRIMARY KEY CHECK(id > 0), content_version TEXT NOT NULL, seed INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active','replaced')),
      day INTEGER NOT NULL CHECK(day >= 1), cycle INTEGER NOT NULL CHECK(cycle >= 1),
      phase TEXT NOT NULL CHECK(phase IN ('morning','afternoon','night')),
      gold INTEGER NOT NULL CHECK(gold >= 0), ap INTEGER NOT NULL CHECK(ap BETWEEN 0 AND 6),
      repaired INTEGER NOT NULL CHECK(repaired IN (0,1)),
      market_open INTEGER NOT NULL CHECK(market_open IN (0,1))
    );
    CREATE UNIQUE INDEX active_world ON worlds(status) WHERE status = 'active';
    CREATE TABLE profile(
      id INTEGER PRIMARY KEY CHECK(id = 1), current_run INTEGER REFERENCES worlds,
      revision INTEGER NOT NULL CHECK(revision >= 0),
      settings TEXT NOT NULL CHECK(json_valid(settings))
    );
    INSERT INTO profile VALUES (1, NULL, 0,
      '{"music":60,"effects":70,"scale":100,"labels":true,"reduced":false,"keys":"WLGV"}');

    CREATE TABLE stock(
      run INTEGER NOT NULL REFERENCES worlds, item TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity >= 0), PRIMARY KEY(run,item)
    );
    CREATE TABLE visits(
      run INTEGER NOT NULL REFERENCES worlds, route TEXT NOT NULL,
      count INTEGER NOT NULL CHECK(count >= 0), PRIMARY KEY(run,route)
    );
    CREATE TABLE visitors(
      run INTEGER NOT NULL REFERENCES worlds, visitor TEXT NOT NULL,
      trust INTEGER NOT NULL CHECK(trust BETWEEN 0 AND 100),
      clue_known INTEGER NOT NULL CHECK(clue_known IN (0,1)),
      best_scene TEXT, last_reply TEXT, PRIMARY KEY(run,visitor)
    );
    CREATE TABLE commissions(
      run INTEGER NOT NULL REFERENCES worlds, id TEXT NOT NULL, visitor TEXT NOT NULL,
      due_day INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN
        ('available','accepted','crafted','delivered','resolved','declined','expired')),
      late INTEGER NOT NULL CHECK(late IN (0,1)), delivered_day INTEGER, payout INTEGER, reply TEXT,
      PRIMARY KEY(run,id), FOREIGN KEY(run,visitor) REFERENCES visitors(run,visitor)
    );
    CREATE INDEX commissions_status ON commissions(run,status);
    CREATE TABLE recipes(
      id INTEGER PRIMARY KEY CHECK(id > 0), run INTEGER NOT NULL REFERENCES worlds,
      slots TEXT NOT NULL, pinned INTEGER NOT NULL CHECK(pinned IN (0,1)),
      UNIQUE(run,slots), UNIQUE(run,id)
    );

    -- SQLite needs a table copy to add the two same-run foreign keys.
    ALTER TABLE dreams RENAME TO legacy_dreams;
    CREATE TABLE dreams(
      id INTEGER PRIMARY KEY, run INTEGER REFERENCES worlds, commission TEXT, recipe INTEGER,
      traits TEXT CHECK(traits IS NULL OR json_valid(traits)), match INTEGER, day INTEGER,
      UNIQUE(run,commission),
      FOREIGN KEY(run,commission) REFERENCES commissions(run,id),
      FOREIGN KEY(run,recipe) REFERENCES recipes(run,id)
    );
    INSERT INTO dreams(id) SELECT id FROM legacy_dreams;
    DROP TABLE legacy_dreams;
    CREATE TRIGGER require_dream_history BEFORE INSERT ON dreams
    WHEN NEW.run IS NULL OR NEW.commission IS NULL OR NEW.recipe IS NULL
         OR NEW.traits IS NULL OR NEW.match IS NULL OR NEW.day IS NULL
    BEGIN SELECT RAISE(ABORT, 'New dreams require a complete weave.'); END;

    CREATE TABLE discoveries(
      run INTEGER NOT NULL REFERENCES worlds, id TEXT NOT NULL, day INTEGER NOT NULL,
      source TEXT NOT NULL, PRIMARY KEY(run,id)
    );
    CREATE TABLE ledger_lines(
      id INTEGER PRIMARY KEY, run INTEGER NOT NULL REFERENCES worlds, day INTEGER NOT NULL,
      kind TEXT NOT NULL, source TEXT NOT NULL,
      gold_delta INTEGER NOT NULL, ap_delta INTEGER NOT NULL,
      stock_delta TEXT NOT NULL CHECK(json_valid(stock_delta)),
      detail TEXT NOT NULL CHECK(json_valid(detail))
    );
    CREATE INDEX ledger_day ON ledger_lines(run,day);
    CREATE TABLE days(
      run INTEGER NOT NULL REFERENCES worlds, day INTEGER NOT NULL, opening INTEGER NOT NULL,
      closed INTEGER NOT NULL CHECK(closed IN (0,1)), closing INTEGER, overhead INTEGER,
      waived INTEGER, bundle_claimed INTEGER NOT NULL CHECK(bundle_claimed IN (0,1)),
      PRIMARY KEY(run,day)
    );
    CREATE UNIQUE INDEX open_day ON days(run) WHERE closed = 0;
    CREATE TABLE drafts(
      run INTEGER PRIMARY KEY REFERENCES worlds, scene TEXT NOT NULL, selection TEXT NOT NULL,
      commission TEXT, slots TEXT NOT NULL, tree TEXT NOT NULL,
      FOREIGN KEY(run,commission) REFERENCES commissions(run,id)
    );
    CREATE TABLE cycles(
      run INTEGER NOT NULL REFERENCES worlds, cycle INTEGER NOT NULL, first_day INTEGER NOT NULL,
      deliveries INTEGER NOT NULL, routes TEXT NOT NULL CHECK(json_valid(routes)),
      influence TEXT NOT NULL CHECK(json_valid(influence)),
      tree_stage TEXT NOT NULL CHECK(tree_stage IN ('locked','rooted','blooming')),
      traded INTEGER NOT NULL CHECK(traded IN (0,1)), PRIMARY KEY(run,cycle)
    );
    CREATE TABLE years(
      id INTEGER PRIMARY KEY, run INTEGER NOT NULL REFERENCES worlds, cycle INTEGER NOT NULL,
      destiny TEXT NOT NULL, emphasis TEXT NOT NULL,
      snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
      format_version INTEGER NOT NULL, UNIQUE(run,cycle)
    );
    CREATE TABLE town(
      run INTEGER PRIMARY KEY REFERENCES worlds, cursor_utc INTEGER NOT NULL,
      paused INTEGER NOT NULL CHECK(paused IN (0,1)), sequence INTEGER NOT NULL,
      last_seen INTEGER NOT NULL,
      ambient_count INTEGER NOT NULL CHECK(ambient_count BETWEEN 0 AND 3),
      threads TEXT NOT NULL CHECK(json_valid(threads)),
      landmarks TEXT NOT NULL CHECK(json_valid(landmarks)),
      highlights TEXT NOT NULL CHECK(json_valid(highlights)),
      last_featured TEXT NOT NULL CHECK(json_valid(last_featured))
    );
    CREATE TABLE town_news(
      run INTEGER NOT NULL REFERENCES worlds, sequence INTEGER NOT NULL, cause TEXT NOT NULL,
      step INTEGER NOT NULL, scene TEXT NOT NULL, visitor TEXT, action TEXT NOT NULL,
      origin TEXT NOT NULL CHECK(origin IN ('play','ambient')),
      PRIMARY KEY(run,sequence), UNIQUE(run,cause,step)
    );
    CREATE TABLE storytelling(
      run INTEGER PRIMARY KEY REFERENCES worlds, enabled INTEGER NOT NULL DEFAULT 0
      CHECK(enabled IN (0,1)), last_attempt_day INTEGER, consent_version INTEGER NOT NULL
    );
    CREATE TABLE story_choices(
      run INTEGER NOT NULL REFERENCES worlds, category TEXT NOT NULL, mode TEXT NOT NULL,
      value TEXT NOT NULL, source TEXT NOT NULL, expires_utc INTEGER, order_id TEXT,
      PRIMARY KEY(run,category,mode),
      FOREIGN KEY(run,order_id) REFERENCES commissions(run,id)
    );
    CREATE TABLE stories(
      id INTEGER PRIMARY KEY, run INTEGER NOT NULL REFERENCES worlds, commission TEXT NOT NULL,
      letter TEXT NOT NULL, dream TEXT NOT NULL, slots TEXT NOT NULL, goal TEXT NOT NULL,
      reason TEXT NOT NULL, quest_state TEXT NOT NULL, consent_version INTEGER NOT NULL,
      UNIQUE(run,commission), FOREIGN KEY(run,commission) REFERENCES commissions(run,id)
    );
    CREATE TABLE receipts(
      request_id TEXT PRIMARY KEY NOT NULL, event TEXT NOT NULL,
      input TEXT CHECK(input IS NULL OR json_valid(input)),
      result TEXT NOT NULL CHECK(json_valid(result)), revision INTEGER NOT NULL
    );
    """,
]

trick = Trick(MIGRATIONS)


@trick.handler("overview")
def overview() -> Result:
    with trick.db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM dreams").fetchone()[0]
    return {"count": count}


CONTENT_VERSION = "1"
CRITICAL_TRAITS = 2
BONUSES = 4
PAIR_SIZE = 2
MAX_VOLUME = 100
SHORTCUTS = 4
LOOM_SOCKETS = 5
COUNTER_PLACES = 3
TRAIT_ORDER = "SWNAIMT"
TRAITS = set(TRAIT_ORDER)
DOMAINS = ["Discovery", "Abundance", "Imagination", "Prosperity", "Harmony", "Mystery"]


def require(condition: bool) -> None:
    if not condition:
        raise Fail(GENERIC_ERROR)


def unique_fields(fields: list[tuple[str, object]]) -> dict[str, object]:
    result = dict(fields)
    require(len(result) == len(fields))
    return result


def validate_vector(vector: list[int]) -> None:
    require(len(vector) == len(TRAITS) and all(type(n) is int for n in vector))


def load_catalog(version: str) -> dict[str, Any]:
    require(version == CONTENT_VERSION)
    path = Path(__file__).with_name("catalog-1.json")
    data: dict[str, Any] = json.loads(path.read_text(), object_pairs_hook=unique_fields)
    require(data["version"] == version and list(data["domains"]) == DOMAINS)
    items = data["ingredients"]
    regular = "MOO MEL ORC OCE STA PEA DUS LAU IDE BUD INK BEL SHA SUN MOS KEY RAI COI FOG KTE"
    require(set(items) == set(regular.split()) | {"SEC", "SEE", "MID", "PRO", "ECH"})
    require(list(data["visitors"]) == ["ORI", "CLK", "CAR", "ROW", "ELA", "MER", "KEE", "DRE"])
    require(list(data["routes"]) == ["forest", "sea", "library"])
    require(data["fees"] == {"R": 70, "P": 100, "X": 100, "L": 150})
    for key, item in items.items():
        validate_vector(item["traits"])
        require(item["domain"] in DOMAINS and bool(item["motif"]))
        price = item["price"]
        require(type(price) is int and price > 0 if key in regular.split() else price is None)
    motifs = {item["motif"] for item in items.values()}
    for visitor in data["visitors"].values():
        validate_vector(visitor["target"])
        require(visitor["tier"] in data["fees"] and visitor["domain"] in DOMAINS)
        require(visitor["required"] in motifs and visitor["forbidden"] in motifs | {None})
        require(
            len(set(visitor["critical"])) == CRITICAL_TRAITS and set(visitor["critical"]) <= TRAITS
        )
    validate_discoveries(data)
    validate_milestones(data, motifs)
    return data


def validate_discoveries(data: dict[str, Any]) -> None:
    expected = {"L01": "repair", "Y01": "seal"}
    for prefix, group in (("C", "visitors"), ("V", "routes"), ("R", "reactions")):
        for number, key in enumerate(data[group], 1):
            expected[f"{prefix}{number:02}"] = key
    require(data["discoveries"] == expected)
    items = data["ingredients"].keys()
    for route in data["routes"].values():
        require(route["guarantee"] in items and route["visitor"] in data["visitors"])
        require(len(route["bonuses"]) == BONUSES and set(route["bonuses"]) <= items)
    pairs = set()
    require(set(data["reactions"]) == {f"R{i:02}" for i in range(1, 13)})
    for reaction in data["reactions"].values():
        pair = tuple(reaction["pair"])
        require(len(pair) == PAIR_SIZE and set(pair) <= items and pair not in pairs)
        require(set(reaction["delta"]) <= TRAITS)
        pairs.add(pair)


def validate_milestones(data: dict[str, Any], motifs: set[str]) -> None:
    scenes = data["scenes"]
    require(set(scenes) == {f"{i:02}" for i in range(1, 39)})
    require(all(scene["illustration"] in scenes for scene in scenes.values()))
    for domain in data["domains"].values():
        require(domain["scene"] in scenes and domain["motif"] in motifs)
    for stage, deliveries, routes, source in (
        ("rooted", 3, 2, "Tree takes root"),
        ("blooming", 5, 3, "Tree blooms"),
    ):
        milestone = data["milestones"][stage]
        require(milestone["deliveries"] == deliveries and milestone["routes"] == routes)
        gifts = [k for k, item in data["ingredients"].items() if item["source"] == source]
        require(milestone["grants"] == gifts)


def read_letters(
    conn: sqlite3.Connection, run: int, catalog: dict[str, Any], *, include_order: str | None = None
) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT c.*, v.trust, v.clue_known, d.id AS dream
        FROM commissions c JOIN visitors v ON (v.run,v.visitor) = (c.run,c.visitor)
        LEFT JOIN dreams d ON (d.run,d.commission) = (c.run,c.id)
        WHERE c.run = ? AND (c.status NOT IN ('declined','expired') OR c.id = ?)
        ORDER BY c.due_day DESC, c.id
    """,
        (run, include_order),
    )
    letters = []
    for row in rows:
        visitor = catalog["visitors"][row["visitor"]]
        letters.append(
            {
                "id": row["id"],
                "visitor": row["visitor"],
                "request": visitor["request"],
                "tier": visitor["tier"],
                "fee": catalog["fees"][visitor["tier"]],
                "dueDay": row["due_day"],
                "status": row["status"],
                "late": bool(row["late"]),
                "clue": visitor["clue"] if row["clue_known"] else None,
                "trust": row["trust"],
                "dream": row["dream"],
                "payout": row["payout"],
                "reply": row["reply"] if row["status"] == "resolved" else None,
            }
        )
    return letters


def next_step(world: sqlite3.Row, letters: list[dict[str, Any]]) -> str:
    if not world["repaired"]:
        return "Mend the Loom."
    if world["day"] == 1:
        status = next(letter["status"] for letter in letters if letter["id"] == "1ORI")
        if status == "crafted" and world["phase"] != "night":
            return "Begin night to deliver Orion's dream."
        return {
            "available": "Read Orion's letter.",
            "accepted": "Finish Orion's dream at the Loom.",
            "crafted": "Deliver Orion's dream.",
            "delivered": "Close the ledger for Orion's reply.",
        }[status]
    if world["phase"] == "night":
        return "Review tonight's ledger."
    return "Read your letters in Correspondence."


BRANCHES = ("Growth", "Discovery", "Renewal")
STABLE_SCENES = {f"{i:02}" for i in range(2, 31)} - {"15", "16", "19", "21", "24", "28"}


def valid_slots(ids: list[str], catalog: dict[str, Any]) -> bool:
    return len(ids) == LOOM_SOCKETS and set(ids) <= catalog["ingredients"].keys() | {"-"}


def valid_tree(tree: str, catalog: dict[str, Any]) -> bool:
    items = catalog["ingredients"].keys() | {"-"}
    motifs = {domain["motif"] for domain in catalog["domains"].values()} | {"-"}
    positions = [items, *([items, items, motifs] * len(BRANCHES)), set(BRANCHES) | {"-"}]
    tokens = tree.split(",")
    if len(tokens) != len(positions) or not all(
        token in allowed for token, allowed in zip(tokens, positions, strict=True)
    ):
        return False
    if tokens[-1] == "-":
        return True
    start = 1 + 3 * BRANCHES.index(tokens[-1])
    return "-" not in tokens[start : start + 3]


def read_draft(
    conn: sqlite3.Connection,
    world: sqlite3.Row,
    catalog: dict[str, Any],
    letters: list[dict[str, Any]],
) -> dict[str, Any] | None:
    run = world["id"]
    row = conn.execute(
        """
        SELECT scene, selection, commission AS "order", slots, tree FROM drafts WHERE run = ?
        """,
        (run,),
    ).fetchone()
    if not row:
        return None
    draft = dict(row)
    require(draft["scene"] in STABLE_SCENES)
    if draft["slots"]:
        slots = draft["slots"].split(",")
        require(valid_slots(slots, catalog))
    if draft["tree"]:
        require(valid_tree(draft["tree"], catalog))
        require(world["tree_stage"] != "locked")

    selected = draft["selection"]
    known = (
        not selected
        or selected in BRANCHES
        or selected in catalog["ingredients"]
        or selected in catalog["routes"]
        or any(selected in (letter["visitor"], letter["id"]) for letter in letters)
        or (
            selected.isdecimal()
            and conn.execute(
                "SELECT 1 FROM recipes WHERE run=? AND id=?", (run, selected)
            ).fetchone()
            is not None
        )
    )
    if not known:
        draft.update(scene="04", selection="")
    if not world["repaired"]:
        draft.update(scene="02", selection="")
    return draft


def world_summary(world: sqlite3.Row) -> dict[str, object]:
    return {
        "run": world["id"],
        "status": world["status"],
        "day": world["day"],
        "cycle": world["cycle"],
        "phase": world["phase"],
        "gold": world["gold"],
        "ap": world["ap"],
        "repaired": bool(world["repaired"]),
    }


def resume(conn: sqlite3.Connection, run: int, *, ranked: bool = False) -> dict[str, object]:
    world = conn.execute(
        """
        SELECT w.*, c.tree_stage, c.influence, t.sequence, t.highlights
        FROM worlds w JOIN cycles c ON (c.run,c.cycle) = (w.id,w.cycle)
        JOIN town t ON t.run = w.id WHERE w.id = ? AND w.status = 'active'
    """,
        (run,),
    ).fetchone()
    require(world is not None)
    catalog = load_catalog(world["content_version"])
    letters = read_letters(conn, run, catalog)
    highlights = json.loads(world["highlights"])
    if ranked and world["day"] > 1:
        # Carried work can be due days before the morning its reply appears.
        deliveries = conn.execute(
            """SELECT source FROM ledger_lines
               WHERE run=? AND day=? AND kind='Delivery' ORDER BY id""",
            (run, world["day"] - 1),
        )
        reply_order = {row["source"]: i for i, row in enumerate(deliveries, 1)}
        for letter in letters:
            if letter["id"] in highlights:
                letter["highlighted"] = True
            if letter["id"] in reply_order and letter["status"] == "resolved":
                letter["replyOrder"] = reply_order[letter["id"]]
        letters.sort(
            key=lambda letter: (
                highlights.index(letter["id"]) if letter["id"] in highlights else len(highlights)
            )
        )
    draft = read_draft(conn, world, catalog, letters)
    influence = json.loads(world["influence"])
    require(isinstance(influence, list) and len(influence) == len(DOMAINS))
    require(all(type(n) in (int, float) and n >= 0 for n in influence))
    unlocks = ["loom", "correspondence"] if world["repaired"] else []
    if world["day"] > 1:
        unlocks.extend(["map", "stall", "journal"])
    if world["market_open"]:
        unlocks.append("market")
    if world["tree_stage"] != "locked":
        unlocks.append(world["tree_stage"])
    return {
        "summary": world_summary(world),
        "letters": letters,
        "draft": draft,
        "unlocks": unlocks,
        "influence": influence,
        "townSequence": world["sequence"],
        "nextStep": next_step(world, letters),
    }


def settings_error(settings: dict[str, Any]) -> str | None:
    keys = settings["keys"]
    if not (
        all(
            type(settings[k]) is int and 0 <= settings[k] <= MAX_VOLUME
            for k in ("music", "effects")
        )
        and settings["scale"] in (100, 125, 150, 200)
        and isinstance(keys, str)
        and len(keys) == SHORTCUTS
        and keys.isascii()
        and keys.isalpha()
        and keys.isupper()
    ):
        return "Check the volume, text size and shortcut keys."
    if len(set(keys)) != SHORTCUTS:
        return "Two actions cannot use the same key."
    return None


def read_settings(raw: str) -> dict[str, Any]:
    settings: dict[str, Any] = json.loads(raw)
    require(set(settings) == {"music", "effects", "scale", "labels", "reduced", "keys"})
    require(all(type(settings[k]) is bool for k in ("labels", "reduced")))
    require(settings_error(settings) is None)
    return settings


@trick.handler("workshop")
def workshop() -> Result:
    with trick.db() as conn:
        profile = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
        common = {
            "revision": profile["revision"],
            "settings": read_settings(profile["settings"]),
            "bookCount": conn.execute("SELECT COUNT(*) FROM years").fetchone()[0],
        }
        if profile["current_run"] is not None:
            return {**common, **resume(conn, profile["current_run"], ranked=True)}
        require(conn.execute("SELECT 1 FROM worlds WHERE status = 'active'").fetchone() is None)
        load_catalog(CONTENT_VERSION)
        return {
            **common,
            "summary": None,
            "letters": [],
            "draft": None,
            "unlocks": [],
            "influence": [],
            "townSequence": 0,
            "nextStep": "Start a new Workshop.",
        }


ACK_FIELDS = {
    "story_settings": ("enabled",),
    "story_choice": ("applied",),
    "offer_story": ("storyId", "order"),
    "quest": ("storyId", "questState"),
}
OWNER_RECEIPTS = {*ACK_FIELDS, "pause_town", "invite_story"}


@trick.handler("receipt")
def receipt() -> Result:
    request_id = trick.param("request_id")
    if not request_id.strip():
        raise Fail("A request ID is required.")
    with trick.db() as conn:
        revision = conn.execute("SELECT revision FROM profile WHERE id = 1").fetchone()[0]
        row = conn.execute(
            "SELECT event, result, revision FROM receipts WHERE request_id = ?", (request_id,)
        ).fetchone()
    if row is None:
        return {"revision": revision, "found": False, "event": None, "result": None}

    event = row["event"]
    if event in OWNER_RECEIPTS and trick.env.get("TRICK_CALLER_ROLE") != "owner":
        raise Fail("Only the Workshop owner can use this feature.")
    result = json.loads(row["result"])
    if event in ACK_FIELDS:
        result = {
            "ok": True,
            "request_id": request_id,
            "revision": row["revision"],
            **{key: result[key] for key in ACK_FIELDS[event] if key in result},
        }
    return {"revision": revision, "found": True, "event": event, "result": result}


def commit_event(
    event: str,
    request_id: str,
    revision: int,
    fields: dict[str, Any],
    apply: Callable[[sqlite3.Connection, sqlite3.Row, dict[str, Any]], dict[str, object]],
) -> Result:
    if not request_id.strip():
        raise Fail("A request ID is required.")
    payload = {"request_id": request_id, "revision": revision, **fields}
    with trick.db() as conn:
        receipt = conn.execute(
            "SELECT * FROM receipts WHERE request_id=?", (request_id,)
        ).fetchone()
        if receipt:
            if receipt["event"] != event or json.loads(receipt["input"]) != payload:
                raise Fail("This request was already used for a different action.")
            result: dict[str, object] = json.loads(receipt["result"])
            return result
        profile = conn.execute(
            """SELECT p.*, w.day, w.phase, w.repaired FROM profile p
               LEFT JOIN worlds w ON w.id=p.current_run AND w.status='active' WHERE p.id=1"""
        ).fetchone()
        if profile["revision"] != revision:
            raise Fail("The Workshop changed. Review it and try again.")
        if event not in ("new_game", "preferences"):
            if profile["day"] is None:
                raise Fail("Start or continue a world first.")
            if not profile["repaired"] and event not in ("repair_loom", "save_draft"):
                raise Fail("That part of the Workshop is still locked.")
        outcome = apply(conn, profile, fields)
        conn.execute("UPDATE profile SET revision=revision+1 WHERE id=1")
        result = {"ok": True, "request_id": request_id, "revision": revision + 1, **outcome}
        conn.execute(
            "INSERT INTO receipts(request_id,event,input,result,revision) VALUES (?,?,?,?,?)",
            (request_id, event, json.dumps(payload), json.dumps(result), revision + 1),
        )
        return result


@trick.handler("preferences")
def preferences() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    settings = {
        "music": trick.payload("music", int),
        "effects": trick.payload("effects", int),
        "scale": trick.payload("scale", int),
        "labels": trick.payload("labels", bool),
        "reduced": trick.payload("reduced", bool),
        "keys": trick.payload("keys"),
    }
    return commit_event("preferences", request_id, revision, settings, save_settings)


def save_settings(
    conn: sqlite3.Connection, profile: sqlite3.Row, settings: dict[str, Any]
) -> dict[str, object]:
    if error := settings_error(settings):
        raise Fail(error)
    run = profile["current_run"]
    summary = resume(conn, run)["summary"] if run is not None else None
    conn.execute("UPDATE profile SET settings=? WHERE id=1", (json.dumps(settings),))
    return {
        "summary": summary,
        "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
        "settings": settings,
    }


MAX_DOMAIN_SCORE = 100


def read_forecast(data: dict[str, Any], destiny: str) -> dict[str, Any]:
    require(data["leader"] == destiny)
    require(data["tieBreak"] is None or isinstance(data["tieBreak"], str))
    forecast = {"leader": destiny, "tieBreak": data["tieBreak"]}
    for key in ("fits", "affinity", "prior", "alignment", "scores"):
        values = data[key]
        require(isinstance(values, list))
        require(len(values) == len(BRANCHES if key == "fits" else DOMAINS))
        require(all(type(n) in (int, float) and 0 <= n <= MAX_DOMAIN_SCORE for n in values))
        forecast[key] = values
    return forecast


def read_ledger_line(line: dict[str, Any], catalog: dict[str, Any]) -> dict[str, Any]:
    require(all(isinstance(line[k], str) for k in ("kind", "source")))
    require(type(line["gold"]) is int and type(line["ap"]) is int)
    stock = []
    for delta in line["stock"]:
        require(delta["item"] in catalog["ingredients"] and type(delta["quantity"]) is int)
        stock.append({"item": delta["item"], "quantity": delta["quantity"]})
    return {**{k: line[k] for k in ("kind", "source", "gold", "ap")}, "stock": stock}


def read_book_day(day: dict[str, Any], catalog: dict[str, Any]) -> dict[str, Any]:
    amounts = ("day", "opening", "revenue", "purchases", "overhead", "waived", "closing")
    require(all(type(day[k]) is int for k in amounts))
    lines = [read_ledger_line(line, catalog) for line in day["lines"]]
    return {**{k: day[k] for k in amounts}, "lines": lines}


def validate_recipe(sequence: str, catalog: dict[str, Any]) -> None:
    slots = sequence.split(",")
    require(len(slots) == LOOM_SOCKETS and set(slots) <= catalog["ingredients"].keys())


def read_page(row: sqlite3.Row) -> dict[str, Any]:
    """Version 1 is a public record. Never merge arbitrary snapshot or story fields."""
    require(row["format_version"] == 1)
    catalog = load_catalog("1")
    snapshot = json.loads(row["snapshot"], object_pairs_hook=unique_fields)
    require(row["destiny"] in DOMAINS and row["emphasis"] in BRANCHES)
    require(snapshot["illustration"] in DOMAINS and type(snapshot["closing"]) is int)
    for key in ("details", "discoveries", "routes", "replies", "recipes", "ledger"):
        require(isinstance(snapshot[key], list))
    require(all(isinstance(text, str) for text in snapshot["details"]))
    require(set(snapshot["discoveries"]) <= catalog["discoveries"].keys())
    for reply in snapshot["replies"]:
        require(reply["text"] in catalog["visitors"][reply["visitor"]]["replies"])
    dream = snapshot["bestDream"]
    if dream is None:
        require(sorted(snapshot["routes"]) == sorted(catalog["routes"]))
    else:
        require(not snapshot["routes"] and dream["visitor"] in catalog["visitors"])
        require(isinstance(dream["order"], str))
        require(all(type(dream[k]) is int for k in ("id", "recipe", "day", "match", "payout")))
        validate_vector(dream["traits"])
    for recipe in [*snapshot["recipes"], *([dream] if dream else [])]:
        require(type(recipe["id"]) is int)
        validate_recipe(recipe["slots"], catalog)
    return {
        **{k: row[k] for k in ("id", "run", "cycle", "destiny", "emphasis")},
        **{k: snapshot[k] for k in ("illustration", "details", "discoveries", "closing", "routes")},
        "replies": [{"visitor": r["visitor"], "text": r["text"]} for r in snapshot["replies"]],
        "recipes": [{"id": r["id"], "slots": r["slots"]} for r in snapshot["recipes"]],
        "ledger": [read_book_day(day, catalog) for day in snapshot["ledger"]],
        "forecast": read_forecast(snapshot["forecast"], row["destiny"]),
        "bestDream": None
        if dream is None
        else {
            k: dream[k]
            for k in (
                "id",
                "order",
                "visitor",
                "recipe",
                "slots",
                "day",
                "traits",
                "match",
                "payout",
            )
        },
    }


@trick.handler("book")
def book() -> Result:
    entry = trick.param("entry", int)
    with trick.db() as conn:
        revision = conn.execute("SELECT revision FROM profile WHERE id=1").fetchone()[0]
        if entry == 0:
            rows = conn.execute("SELECT id,run,cycle,destiny,emphasis FROM years ORDER BY id DESC")
            return {"revision": revision, "entries": [dict(row) for row in rows], "entry": None}
        # Bind decimal text so even an out-of-range ID is a miss in SQLite.
        row = conn.execute("SELECT * FROM years WHERE id=? AND id>0", (str(entry),)).fetchone()
        if row is None:
            raise Fail("That celebration is not in the Book of Years.")
        return {"revision": revision, "entries": [], "entry": read_page(row)}


@trick.handler("new_game")
def new_game() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    replace = trick.payload("replace", bool)
    return commit_event("new_game", request_id, revision, {"replace": replace}, start_workshop)


def start_workshop(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    read_settings(profile["settings"])
    previous = profile["current_run"]
    if previous is not None:
        if not fields["replace"]:
            raise Fail("Confirm before replacing your current world.")
        resume(conn, previous)  # Never replace an unreadable Workshop.
        conn.execute("DELETE FROM drafts WHERE run=?", (previous,))
        conn.execute("DELETE FROM stories WHERE run=?", (previous,))
        conn.execute("DELETE FROM story_choices WHERE run=?", (previous,))
        conn.execute("DELETE FROM storytelling WHERE run=?", (previous,))
        conn.execute("UPDATE worlds SET status='replaced' WHERE id=?", (previous,))
    run = conn.execute("SELECT coalesce(max(id), 0) + 1 FROM worlds").fetchone()[0]
    conn.execute(
        """INSERT INTO worlds(id,content_version,seed,status,day,cycle,phase,
                              gold,ap,repaired,market_open)
           VALUES (?,?,?,'active',1,1,'morning',120,6,0,0)""",
        (run, CONTENT_VERSION, run),
    )
    conn.execute(
        "INSERT INTO days(run,day,opening,closed,bundle_claimed) VALUES (?,1,120,0,0)", (run,)
    )
    conn.execute("INSERT INTO cycles VALUES (?,1,1,0,'[]','[0,0,0,0,0,0]','locked',0)", (run,))
    conn.execute("INSERT INTO town VALUES (?,0,0,0,0,0,'[]','{}','[]','{}')", (run,))
    conn.execute("INSERT INTO storytelling(run,enabled,consent_version) VALUES (?,0,0)", (run,))
    conn.execute("INSERT INTO drafts VALUES (?,'02','',NULL,'','')", (run,))
    catalog = load_catalog(CONTENT_VERSION)
    conn.executemany(
        "INSERT INTO visitors(run,visitor,trust,clue_known) VALUES (?,?,0,0)",
        [(run, visitor) for visitor in catalog["visitors"]],
    )
    stock = [
        {"item": item, "quantity": 2}
        for item, jar in catalog["ingredients"].items()
        if jar["source"] == "Common"
    ]
    conn.executemany(
        "INSERT INTO stock VALUES (?,?,?)",
        [(run, jar["item"], jar["quantity"]) for jar in stock],
    )
    # The 120 G is the opening balance, never a second credit.
    conn.execute(
        """INSERT INTO ledger_lines(run,day,kind,source,gold_delta,ap_delta,stock_delta,detail)
           VALUES (?,1,'Start','new_game',0,6,?,'{}')""",
        (run, json.dumps(stock)),
    )
    conn.execute("UPDATE profile SET current_run=? WHERE id=1", (run,))
    current = resume(conn, run)
    return {
        "summary": current["summary"],
        "draft": current["draft"],
        "run": run,
        "changes": {"gold": 0, "ap": 6, "stock": stock, "discoveries": [], "trust": 0},
    }


@trick.handler("repair_loom")
def repair_loom() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    return commit_event("repair_loom", request_id, revision, {}, mend_loom)


def mend_loom(
    conn: sqlite3.Connection, profile: sqlite3.Row, _fields: dict[str, Any]
) -> dict[str, object]:
    run = profile["current_run"]
    if profile["phase"] != "morning":
        raise Fail("You cannot do that in this part of the day.")
    if profile["repaired"] or profile["day"] != 1:
        raise Fail("That step is already complete or unavailable.")
    conn.execute("UPDATE worlds SET repaired=1 WHERE id=?", (run,))
    conn.execute("INSERT INTO discoveries(run,id,day,source) VALUES (?,'L01',1,'repair')", (run,))
    conn.execute(
        """INSERT INTO commissions(run,id,visitor,due_day,status,late)
           VALUES (?,'1ORI','ORI',1,'available',0)""",
        (run,),
    )
    current = resume(conn, run)
    letters = current["letters"]
    if not isinstance(letters, list) or len(letters) != 1:
        raise Fail(GENERIC_ERROR)
    return {
        "summary": current["summary"],
        "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": ["L01"], "trust": 0},
        "letter": letters[0],
    }


ASKABLE = ("available", "accepted")
TRUST_BANDS = ((85, 8), (70, 4), (50, 0), (0, -3))


def projected_fee(base: int, match: int | None, *, late: bool) -> int:
    # Unwoven work compares base fees. Round only after the late adjustment.
    percent = 100 if match is None else 50 + match
    return (base * percent * (9 if late else 10) + 500) // 1000


def projection(letter: dict[str, Any], match: int) -> tuple[int, int]:
    amount = projected_fee(letter["fee"], match, late=letter["late"])
    change = next(delta for minimum, delta in TRUST_BANDS if match >= minimum)
    trust = letter["trust"]
    return amount, min(100, max(0, trust + change)) - trust


def read_dream(
    conn: sqlite3.Connection, run: int, order: str, catalog: dict[str, Any]
) -> dict[str, Any]:
    row = conn.execute(
        """SELECT d.id,d.commission AS "order",d.recipe,r.slots,d.day,d.traits,d.match
           FROM dreams d JOIN recipes r ON (r.run,r.id)=(d.run,d.recipe)
           WHERE d.run=? AND d.commission=?""",
        (run, order),
    ).fetchone()
    require(row is not None)
    validate_recipe(row["slots"], catalog)
    traits = json.loads(row["traits"])
    validate_vector(traits)
    return {**dict(row), "traits": traits}


def outstanding_letters(letters: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [letter for letter in letters if letter["status"] in ("accepted", "crafted")]


def places_left(letters: list[dict[str, Any]]) -> int:
    return COUNTER_PLACES - len(outstanding_letters(letters))


def current_letters(
    conn: sqlite3.Connection,
    *,
    include_order: str | None = None,
) -> tuple[sqlite3.Row, dict[str, Any], list[dict[str, Any]]]:
    world = conn.execute(
        """SELECT w.*, p.revision FROM profile p JOIN worlds w ON w.id=p.current_run
           WHERE p.id=1 AND w.status='active'"""
    ).fetchone()
    if world is None:
        raise Fail("Start or continue a world first.")
    catalog = load_catalog(world["content_version"])
    letters = read_letters(conn, world["id"], catalog, include_order=include_order)
    return world, catalog, letters


DAILY_OVERHEAD = 5
WAIVED_DAYS = 2


def read_ledger(conn: sqlite3.Connection, day: int) -> dict[str, Any]:
    world, catalog, letters = current_letters(conn)
    run = world["id"]
    if not 1 <= day <= world["day"]:
        raise Fail("Choose a day you have reached.")
    record = conn.execute("SELECT * FROM days WHERE run=? AND day=?", (run, day)).fetchone()
    require(record is not None)
    transfers = conn.execute(
        """SELECT kind, source, gold_delta AS gold, ap_delta AS ap, stock_delta, detail
           FROM ledger_lines WHERE run=? AND day=? ORDER BY id""",
        (run, day),
    )
    lines = []
    for row in transfers:
        line = read_ledger_line({**row, "stock": json.loads(row["stock_delta"])}, catalog)
        if row["kind"] == "Delivery":
            detail = json.loads(row["detail"])
            if "dream" in detail:
                delta = detail["influenceDelta"]
                require(type(detail["dream"]) is int and len(delta) == len(DOMAINS))
                require(all(type(n) in (int, float) and n >= 0 for n in delta))
                line.update(dream=detail["dream"], influenceDelta=delta)
        lines.append(line)
    revenue = sum(line["gold"] for line in lines if line["gold"] > 0)
    purchases = -sum(
        line["gold"] for line in lines if line["gold"] < 0 and line["kind"] != "Overhead"
    )
    outstanding = []
    closed = bool(record["closed"])
    if closed:
        overhead, waived, balance = record["overhead"], record["waived"], record["closing"]
    else:
        available = record["opening"] + revenue - purchases
        require(available >= 0)
        overhead = 0 if day <= WAIVED_DAYS else min(DAILY_OVERHEAD, available)
        waived = DAILY_OVERHEAD - overhead
        balance = available - overhead
        for letter in letters:
            if letter["status"] not in ("accepted", "crafted"):
                continue
            match = None
            if letter["status"] == "crafted":
                match = read_dream(conn, run, letter["id"], catalog)["match"]
            outstanding.append(
                {
                    **letter,
                    "onTimeFee": projected_fee(letter["fee"], match, late=False),
                    "lateFee": projected_fee(letter["fee"], match, late=True),
                }
            )
    return {
        "revision": world["revision"],
        "opening": record["opening"],
        "lines": lines,
        "revenue": revenue,
        "purchases": purchases,
        "overhead": overhead,
        "waived": waived,
        "closing": balance,
        "outstanding": outstanding,
        "warnings": [
            letter["id"] for letter in outstanding if not letter["late"] and letter["dueDay"] <= day
        ],
        "closed": closed,
    }


def find_letter(letters: list[dict[str, Any]], order: str) -> dict[str, Any]:
    letter = next((item for item in letters if item["id"] == order), None)
    if letter is None:
        raise Fail("That Commission is unavailable.")
    return letter


def trait_weights(visitor: dict[str, Any]) -> list[int]:
    return [2 if trait in visitor["critical"] else 1 for trait in TRAIT_ORDER]


@trick.handler("commission")
def commission() -> Result:
    order = trick.param("order")
    with trick.db() as conn:
        world, catalog, letters = current_letters(conn)
        letter = find_letter(letters, order)
        visitor = catalog["visitors"][letter["visitor"]]
        daytime = world["phase"] != "night"
        dream = (
            read_dream(conn, world["id"], order, catalog) if letter["dream"] is not None else None
        )
        payout = trust_delta = None
        if letter["status"] == "crafted" and dream:
            payout, trust_delta = projection(letter, dream["match"])
        return {
            "revision": world["revision"],
            "letter": letter,
            "target": visitor["target"],
            "weights": trait_weights(visitor),
            "required": visitor["required"],
            "forbidden": visitor["forbidden"],
            "canAsk": daytime and letter["status"] in ASKABLE,
            "canAccept": daytime and letter["status"] == "available" and places_left(letters) > 0,
            "dream": dream,
            "projectedPayout": payout,
            "trustDelta": trust_delta,
        }


@trick.handler("ask_clue")
def ask_clue() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    order = trick.payload("order")
    return commit_event("ask_clue", request_id, revision, {"order": order}, reveal_clue)


def reveal_clue(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    if profile["phase"] == "night":
        raise Fail("You cannot do that in this part of the day.")
    run, order = profile["current_run"], fields["order"]
    commission = conn.execute(
        "SELECT visitor, status FROM commissions WHERE run=? AND id=?", (run, order)
    ).fetchone()
    if commission is None:
        raise Fail("That Commission is unavailable.")
    if commission["status"] not in ASKABLE:
        raise Fail("That step is already complete or unavailable.")
    conn.execute(
        "UPDATE visitors SET clue_known=1 WHERE run=? AND visitor=?", (run, commission["visitor"])
    )
    current = resume(conn, run)
    letters = current["letters"]
    if not isinstance(letters, list):
        raise Fail(GENERIC_ERROR)
    return {
        "summary": current["summary"],
        "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
        "letter": next(letter for letter in letters if letter["id"] == order),
    }


@trick.handler("decide")
def decide() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    order = trick.payload("order")
    choice = trick.payload("choice")
    fields = {"order": order, "choice": choice}
    return commit_event("decide", request_id, revision, fields, decide_commission)


def decide_commission(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    run = profile["current_run"]
    order, choice = fields["order"], fields["choice"]
    if profile["phase"] == "night":
        raise Fail("You cannot do that in this part of the day.")
    world = conn.execute("SELECT * FROM worlds WHERE id=?", (run,)).fetchone()
    catalog = load_catalog(world["content_version"])
    # Closed offers are hidden from reads but still have a status for repeat decisions.
    letters = read_letters(conn, run, catalog, include_order=order)
    letter = next((item for item in letters if item["id"] == order), None)
    if letter is None:
        raise Fail("That Commission is unavailable.")
    if letter["status"] != "available":
        raise Fail("That step is already complete or unavailable.")
    free = places_left(letters)
    if choice == "accept":
        if free <= 0:
            raise Fail("All three places are taken.")
        conn.execute(
            "UPDATE visitors SET clue_known=1 WHERE run=? AND visitor=?", (run, letter["visitor"])
        )
        letter["clue"] = catalog["visitors"][letter["visitor"]]["clue"]
        letter["status"] = "accepted"
        free -= 1
    elif choice == "decline":
        if profile["day"] == 1 and order == "1ORI":
            raise Fail("Finish Orion's lesson first.")
        letter["status"] = "declined"
    else:
        raise Fail("Choose accept or decline.")
    conn.execute(
        "UPDATE commissions SET status=? WHERE run=? AND id=?", (letter["status"], run, order)
    )
    return {
        "summary": world_summary(world),
        "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
        "letter": letter,
        "placesLeft": free,
    }


TRIP_AP = 2


def supply_status(world: sqlite3.Row, pearls: int) -> dict[str, str]:
    if world["day"] == 1:
        return {}
    daytime = "night" if world["phase"] == "night" else "open"
    status = {"stall": daytime, "route": daytime, "bundle": "open"}
    if daytime == "open" and world["ap"] < TRIP_AP:
        status["route"] = "lowAP"
    if world["bundle_claimed"]:
        status["bundle"] = "claimed"
    elif world["gold"]:
        status["bundle"] = "needsZeroGold"
    if world["market_open"]:
        status["barter"] = "traded" if world["traded"] else daytime
        if status["barter"] == "open" and not pearls:
            status["barter"] = "needsPearl"
    if world["tree_stage"] != "locked":
        status["Tree takes root"] = "granted"
    if world["tree_stage"] == "blooming":
        status["Tree blooms"] = "granted"
    return status


def item_sources(
    key: str, ingredient: dict[str, Any], routes: dict[str, Any], status: dict[str, str]
) -> list[dict[str, str]]:
    origin = ingredient["source"]
    if key == "ECH":
        return [{"id": "barter", "status": status.get("barter", "locked")}]
    if ingredient["price"] is None:
        return [{"id": "tree", "status": status.get(origin, "locked")}]
    sources = [{"id": "stall", "status": status.get("stall", "locked")}]
    for route, row in routes.items():
        if key == row["guarantee"] or key in row["bonuses"]:
            sources.append({"id": route, "status": status.get("route", "locked")})
    if origin == "Common":
        sources.append({"id": "bundle", "status": status.get("bundle", "locked")})
    return sources


@trick.handler("supplies")
def supplies() -> Result:
    with trick.db() as conn:
        world = conn.execute(
            """SELECT w.*, p.revision, c.tree_stage, c.traded, d.bundle_claimed
               FROM profile p JOIN worlds w ON w.id=p.current_run
               JOIN cycles c ON (c.run,c.cycle)=(w.id,w.cycle)
               JOIN days d ON (d.run,d.day)=(w.id,w.day)
               WHERE p.id=1 AND w.status='active'"""
        ).fetchone()
        if world is None:
            raise Fail("Start or continue a world first.")
        catalog = load_catalog(world["content_version"])
        stock = dict(conn.execute("SELECT item, quantity FROM stock WHERE run=?", (world["id"],)))
        items = catalog["ingredients"]
        status = supply_status(world, stock.get("PEA", 0))
        reserve = (
            ("MOO", "BUD", "IDE", "OCE", "KTE", "PEA", "LAU")
            if world["tree_stage"] == "blooming"
            else ()
        )
        return {
            "revision": world["revision"],
            "items": [
                {
                    "id": key,
                    **ingredient,
                    "available": stock.get(key, 0) > 0,
                    "sources": item_sources(key, ingredient, catalog["routes"], status),
                }
                for key, ingredient in items.items()
            ],
            "stock": [{"item": key, "quantity": stock.get(key, 0)} for key in items],
            "routes": [
                {
                    "id": route,
                    "name": row["name"],
                    "guarantee": row["guarantee"],
                    "bonuses": row["bonuses"],
                    "apCost": TRIP_AP,
                }
                for route, row in catalog["routes"].items()
            ]
            if "route" in status
            else [],
            "bundleAvailable": status.get("bundle") == "open",
            "barterAvailable": status.get("barter") == "open",
            "reserve": [{"item": key, "quantity": 1} for key in reserve],
        }


LAYER_TRAITS = "NASIT"
MIN_STABILITY = 20


@dataclass
class Loom:
    world: sqlite3.Row
    catalog: dict[str, Any]
    letter: dict[str, Any] | None
    stock: dict[str, int]
    known: set[str]

    def reactions(self, ids: list[str], totals: list[int]) -> list[dict[str, Any]]:
        active: list[dict[str, Any]] = []
        if self.world["day"] == 1:
            return active
        for left in range(1, LOOM_SOCKETS):
            for key, row in self.catalog["reactions"].items():
                if row["pair"] != ids[left - 1 : left + 1]:
                    continue
                for trait, delta in row["delta"].items():
                    totals[TRAIT_ORDER.index(trait)] += delta * 100
                active.append({"left": left, "id": key, "name": row["name"], "delta": row["delta"]})
                break
        return active

    def score(self, ids: list[str]) -> dict[str, Any]:
        totals = [0, 0, 0, 0, 0, 0, 2000]
        motifs: list[str] = []
        contributions = []
        empty = []
        for slot, item in enumerate(ids, 1):
            if item == "-":
                empty.append(slot)
                continue
            jar = self.catalog["ingredients"][item]
            if jar["motif"] not in motifs:
                motifs.append(jar["motif"])
            base = jar["traits"]
            boosted = TRAIT_ORDER.index(LAYER_TRAITS[slot - 1])
            bonus = base[boosted] * 35
            for index, value in enumerate(base):
                totals[index] += value * 100
            totals[boosted] += bonus
            contributions.append({"slot": slot, "item": item, "base": base, "bonus": bonus})
        reactions = self.reactions(ids, totals)
        # Negative rounded values clamp to zero, including negative halves.
        traits = [min(100, max(0, (n + 50) // 100)) for n in totals]
        penalties = {"required": 0, "forbidden": 0}
        match = payout = None
        if self.letter and not empty:
            visitor = self.catalog["visitors"][self.letter["visitor"]]
            if visitor["required"] not in motifs:
                penalties["required"] = 15
            if visitor["forbidden"] in motifs:
                penalties["forbidden"] = 20
            weights = trait_weights(visitor)
            difference = sum(
                abs(a - b) * w for a, b, w in zip(traits, visitor["target"], weights, strict=True)
            )
            divisor = sum(weights)
            points = (100 - sum(penalties.values())) * divisor - difference
            match = max(0, (points + divisor // 2) // divisor)
            payout = projection(self.letter, match)[0]
        return {
            "traits": traits,
            "contributions": contributions,
            "motifs": motifs,
            "empty": empty,
            "reactions": reactions,
            "penalties": penalties,
            "match": match,
            "payout": payout,
            "stable": traits[-1] >= MIN_STABILITY,
        }

    def unavailable(self) -> str | None:
        if not self.letter:
            return "That Commission is unavailable."
        if not self.world["repaired"]:
            return "That part of the Workshop is still locked."
        if self.world["phase"] == "night":
            return "You cannot do that in this part of the day."
        if self.letter["status"] != "accepted":
            return "That step is already complete or unavailable."
        return None

    def reason(self, score: dict[str, Any], missing: list[dict[str, Any]]) -> str | None:
        if blocked := self.unavailable():
            return blocked
        if score["empty"]:
            return "Fill all five sockets before weaving."
        if missing:
            return "You do not have enough of those ingredients."
        if not self.world["ap"]:
            return "You do not have enough action points."
        if not self.legal_stability(score):
            return "This dream needs at least 20 stability."
        return None

    def legal_stability(self, score: dict[str, Any]) -> bool:
        return bool(score["stable"] or (self.letter and self.letter["tier"] == "X"))

    def alternatives(self, ids: list[str], counts: Counter[str]) -> list[dict[str, Any]]:
        # A different jar needs a spare copy even if other shortages remain.
        spare = sorted(
            item
            for item, qty in self.stock.items()
            if qty > counts[item] and item in self.catalog["ingredients"]
        )
        best = []
        for index, current in enumerate(ids):
            options = []
            for item in spare:
                if item == current:
                    continue
                candidate = self.score([*ids[:index], item, *ids[index + 1 :]])
                rank = (not self.legal_stability(candidate), -(candidate["match"] or 0), item)
                options.append(
                    (
                        rank,
                        {
                            "slot": index + 1,
                            "item": item,
                            **{k: candidate[k] for k in ("traits", "stable", "match", "payout")},
                        },
                    )
                )
            if options:
                best.append(min(options, key=lambda option: option[0])[1])
        return best

    def evaluate(self, slots: str) -> tuple[dict[str, Any], Counter[str]]:
        ids = slots.split(",")
        if not valid_slots(ids, self.catalog):
            raise Fail("Choose five valid slots, using a blank for an empty one.")
        score = self.score(ids)
        counts = Counter(item for item in ids if item != "-")
        missing = [
            {"item": item, "deficit": qty - self.stock.get(item, 0)}
            for item, qty in counts.items()
            if qty > self.stock.get(item, 0)
        ]
        reason = self.reason(score, missing)
        return {**score, "missing": missing, "reason": reason, "canWeave": reason is None}, counts


def read_loom(conn: sqlite3.Connection, order: str, *, committing: bool = False) -> Loom:
    # A closed offer is hidden from queries, but its status still matters for E06.
    world, catalog, letters = current_letters(conn, include_order=order if committing else None)
    letter = find_letter(letters, order) if order else None
    stock = dict(conn.execute("SELECT item, quantity FROM stock WHERE run=?", (world["id"],)))
    known = {
        row[0] for row in conn.execute("SELECT id FROM discoveries WHERE run=?", (world["id"],))
    }
    return Loom(world, catalog, letter, stock, known)


@trick.handler("preview")
def preview() -> Result:
    order = trick.param("order")
    slots = trick.param("slots")
    with trick.db() as conn:
        loom = read_loom(conn, order)
        score, counts = loom.evaluate(slots)
        return {
            "revision": loom.world["revision"],
            **score,
            "reactions": [
                pair if pair["id"] in loom.known else {"left": pair["left"]}
                for pair in score["reactions"]
            ],
            "alternatives": loom.alternatives(slots.split(","), counts),
        }


@trick.handler("save_draft")
def save_draft() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    fields = {key: trick.payload(key) for key in ("scene", "selection", "order", "slots", "tree")}
    return commit_event("save_draft", request_id, revision, fields, checkpoint)


def valid_selection(
    conn: sqlite3.Connection,
    world: sqlite3.Row,
    fields: dict[str, Any],
    catalog: dict[str, Any],
    letters: list[dict[str, Any]],
) -> bool:
    scene, selection = fields["scene"], fields["selection"]
    run = world["id"]
    if scene not in STABLE_SCENES:
        return False
    if scene in ("02", "03") and world["day"] != 1:
        return False
    if scene in ("22", "23") and world["phase"] != "night":
        return False
    if (
        scene == "29"
        and not conn.execute(
            "SELECT 1 FROM years WHERE run=? AND cycle=?", (run, world["cycle"] - 1)
        ).fetchone()
    ):
        return False
    if not selection:
        return True
    if scene in ("26", "27"):
        return selection in BRANCHES
    if scene in ("08", "09"):
        return selection in catalog["routes"]
    if scene in ("03", "10", "11", "14", "17", "18", "20") and selection in catalog["ingredients"]:
        return True
    if scene in ("12", "13") and selection.isdecimal():
        return (
            conn.execute("SELECT 1 FROM recipes WHERE run=? AND id=?", (run, selection)).fetchone()
            is not None
        )
    return scene in ("03", "04", "06", "07", "12", "13", "17", "18", "20", "22", "23") and any(
        selection in (letter["visitor"], letter["id"]) for letter in letters
    )


def checkpoint(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    world, catalog, letters = current_letters(conn)
    run = profile["current_run"]
    scene, slots, tree = fields["scene"], fields["slots"], fields["tree"]
    stage = conn.execute(
        "SELECT tree_stage FROM cycles WHERE run=? AND cycle=?", (run, world["cycle"])
    ).fetchone()[0]
    if (
        (not world["repaired"] and (scene != "02" or fields["order"] or slots))
        or (world["day"] == 1 and scene in ("08", "09", "11", "12", "13", "14"))
        or (scene == "25" and not world["market_open"])
        or ((tree or scene in ("26", "27")) and stage == "locked")
    ):
        raise Fail("That part of the Workshop is still locked.")
    if fields["order"]:
        find_letter(letters, fields["order"])
    if slots and not valid_slots(slots.split(","), catalog):
        raise Fail("Choose five valid slots, using a blank for an empty one.")
    if tree and not valid_tree(tree, catalog):
        raise Fail("Check the root, branches, motifs and emphasis.")
    if not valid_selection(conn, world, fields, catalog, letters):
        raise Fail("Choose an available scene and selection.")
    draft = {**fields, "order": fields["order"] or None}
    conn.execute(
        """INSERT INTO drafts(run,scene,selection,commission,slots,tree) VALUES (?,?,?,?,?,?)
           ON CONFLICT(run) DO UPDATE SET scene=excluded.scene, selection=excluded.selection,
           commission=excluded.commission, slots=excluded.slots, tree=excluded.tree""",
        (
            profile["current_run"],
            draft["scene"],
            draft["selection"],
            draft["order"],
            draft["slots"],
            draft["tree"],
        ),
    )
    return {
        "summary": world_summary(world),
        "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
        "draft": draft,
    }


@trick.handler("weave")
def weave() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    order = trick.payload("order")
    slots = trick.payload("slots")
    return commit_event("weave", request_id, revision, {"order": order, "slots": slots}, craft)


def craft(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    run, day = profile["current_run"], profile["day"]
    order, slots = fields["order"], fields["slots"]
    if profile["phase"] == "night":
        raise Fail("You cannot do that in this part of the day.")
    loom = read_loom(conn, order, committing=True)
    if blocked := loom.unavailable():
        raise Fail(blocked)
    score, counts = loom.evaluate(slots)
    if score["reason"]:
        raise Fail(score["reason"])

    conn.execute(
        """INSERT INTO recipes(run,slots,pinned) VALUES (?,?,0)
           ON CONFLICT(run,slots) DO NOTHING""",
        (run, slots),
    )
    recipe = conn.execute(
        "SELECT id FROM recipes WHERE run=? AND slots=?", (run, slots)
    ).fetchone()[0]
    conn.execute(
        """INSERT INTO dreams(run,commission,recipe,traits,match,day)
           VALUES (?,?,?,?,?,?)""",
        (run, order, recipe, json.dumps(score["traits"]), score["match"], day),
    )
    conn.execute("UPDATE commissions SET status='crafted' WHERE run=? AND id=?", (run, order))
    conn.execute("UPDATE worlds SET phase='afternoon', ap=ap-1 WHERE id=?", (run,))
    conn.executemany(
        "UPDATE stock SET quantity=quantity-? WHERE run=? AND item=?",
        [(qty, run, item) for item, qty in counts.items()],
    )
    discoveries = list(
        dict.fromkeys(pair["id"] for pair in score["reactions"] if pair["id"] not in loom.known)
    )
    conn.executemany(
        "INSERT INTO discoveries(run,id,day,source) VALUES (?,?,?,'weave')",
        [(run, key, day) for key in discoveries],
    )
    stock = [{"item": item, "quantity": -qty} for item, qty in counts.items()]
    conn.execute(
        """INSERT INTO ledger_lines(run,day,kind,source,gold_delta,ap_delta,stock_delta,detail)
           VALUES (?,?,'Weave',?,0,-1,?,'{}')""",
        (run, day, order, json.dumps(stock)),
    )
    conn.execute(
        """UPDATE drafts SET commission=NULL, slots='',
           selection=CASE WHEN scene IN ('03','17','18','20') THEN '' ELSE selection END
           WHERE run=? AND commission=?""",
        (run, order),
    )
    current = resume(conn, run)
    letters = current["letters"]
    if not isinstance(letters, list):
        raise Fail(GENERIC_ERROR)
    return {
        "summary": current["summary"],
        "changes": {"gold": 0, "ap": -1, "stock": stock, "discoveries": discoveries, "trust": 0},
        "dream": read_dream(conn, run, order, loom.catalog),
        "recipe": recipe,
        "letter": find_letter(letters, order),
        "reactions": score["reactions"],
    }


@trick.handler("phase")
def phase() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    to = trick.payload("to")
    return commit_event("phase", request_id, revision, {"to": to}, change_phase)


def change_phase(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    world, _, letters = current_letters(conn)
    to = fields["to"]
    if (
        to == "night"
        and world["day"] == 1
        and not any(letter["id"] == "1ORI" and letter["dream"] is not None for letter in letters)
    ):
        raise Fail("Finish Orion's lesson first.")
    transition = (world["phase"], to)
    if transition not in (("morning", "afternoon"), ("afternoon", "night"), ("night", "afternoon")):
        raise Fail("You cannot do that in this part of the day.")
    run = profile["current_run"]
    if (
        world["phase"] == "night"
        and conn.execute(
            "SELECT 1 FROM commissions WHERE run=? AND delivered_day=? LIMIT 1",
            (run, world["day"]),
        ).fetchone()
    ):
        raise Fail("You cannot do that in this part of the day.")
    conn.execute("UPDATE worlds SET phase=? WHERE id=?", (to, run))
    return {
        "summary": {**world_summary(world), "phase": to},
        "changes": {"gold": 0, "ap": 0, "stock": [], "discoveries": [], "trust": 0},
        "outstanding": outstanding_letters(letters),
    }


@trick.handler("deliver")
def deliver() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    order = trick.payload("order")
    return commit_event("deliver", request_id, revision, {"order": order}, pay_commission)


def grant_milestones(
    conn: sqlite3.Connection, world: sqlite3.Row, catalog: dict[str, Any]
) -> list[dict[str, Any]]:
    cycle = (world["id"], world["cycle"])
    progress = conn.execute(
        "SELECT tree_stage, deliveries, routes FROM cycles WHERE run=? AND cycle=?", cycle
    ).fetchone()
    routes = len(set(json.loads(progress["routes"])))
    stages = ("locked", "rooted", "blooming")
    stage = progress["tree_stage"]
    gifts: list[dict[str, Any]] = []
    for target in stages[stages.index(stage) + 1 :]:
        rule = catalog["milestones"][target]
        if progress["deliveries"] < rule["deliveries"] and routes < rule["routes"]:
            break
        gifts.extend({"item": item, "quantity": 1} for item in rule["grants"])
        stage = target
    if gifts:
        conn.execute("UPDATE cycles SET tree_stage=? WHERE run=? AND cycle=?", (stage, *cycle))
        conn.executemany(
            """INSERT INTO stock(run,item,quantity) VALUES (?,?,1)
               ON CONFLICT(run,item) DO UPDATE SET quantity=quantity+1""",
            [(world["id"], gift["item"]) for gift in gifts],
        )
    return gifts


def delivery_influence(catalog: dict[str, Any], visitor: str, dream: dict[str, Any]) -> list[float]:
    primary = catalog["visitors"][visitor]["domain"]
    # Counter breaks equal counts by first occurrence in socket order.
    domains = Counter(catalog["ingredients"][item]["domain"] for item in dream["slots"].split(","))
    secondary = domains.most_common(1)[0][0]
    delta: list[float] = [0] * len(DOMAINS)
    delta[DOMAINS.index(primary)] = dream["match"]
    if secondary != primary:
        delta[DOMAINS.index(secondary)] = dream["match"] / 2
    return delta


def pay_commission(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    if profile["phase"] != "night":
        raise Fail("You cannot do that in this part of the day.")
    order = fields["order"]
    world, catalog, letters = current_letters(conn, include_order=order)
    letter = find_letter(letters, order)
    if letter["status"] != "crafted":
        raise Fail("That step is already complete or unavailable.")
    run, day, visitor = world["id"], world["day"], letter["visitor"]
    dream = read_dream(conn, run, order, catalog)
    payout, trust = projection(letter, dream["match"])
    delta = delivery_influence(catalog, visitor, dream)
    conn.execute(
        """UPDATE commissions SET status='delivered', delivered_day=?, payout=?
           WHERE run=? AND id=?""",
        (day, payout, run, order),
    )
    conn.execute(
        "UPDATE visitors SET trust=trust+? WHERE run=? AND visitor=?", (trust, run, visitor)
    )
    conn.execute(
        """UPDATE worlds SET gold=gold+?,
           market_open=market_open OR EXISTS (
               SELECT 1 FROM commissions WHERE run=? AND delivered_day IS NOT NULL AND id<>?
           ) WHERE id=?""",
        (payout, run, order, run),
    )
    cycle = (run, world["cycle"])
    previous = conn.execute(
        "SELECT influence FROM cycles WHERE run=? AND cycle=?", cycle
    ).fetchone()[0]
    totals = [a + b for a, b in zip(json.loads(previous), delta, strict=True)]
    conn.execute(
        "UPDATE cycles SET deliveries=deliveries+1, influence=? WHERE run=? AND cycle=?",
        (json.dumps(totals), *cycle),
    )
    stock = grant_milestones(conn, world, catalog)
    detail = {
        "dream": dream["id"],
        "visitor": visitor,
        "slots": dream["slots"],
        "influenceDelta": delta,
    }
    conn.execute(
        """INSERT INTO ledger_lines(run,day,kind,source,gold_delta,ap_delta,stock_delta,detail)
           VALUES (?,?,'Delivery',?,?,0,?,?)""",
        (run, day, order, payout, json.dumps(stock), json.dumps(detail)),
    )
    return {
        "summary": {**world_summary(world), "gold": world["gold"] + payout},
        "changes": {"gold": payout, "ap": 0, "stock": stock, "discoveries": [], "trust": trust},
        "letter": {
            **letter,
            "status": "delivered",
            "payout": payout,
            "trust": letter["trust"] + trust,
        },
        "payout": payout,
        "influenceDelta": delta,
    }


@trick.handler("ledger")
def ledger() -> Result:
    day = trick.param("day", int)
    with trick.db() as conn:
        conn.execute("PRAGMA query_only = ON")
        return read_ledger(conn, day)


@trick.handler("end_day")
def end_day() -> Result:
    request_id = trick.payload("request_id")
    revision = trick.payload("revision", int)
    accept_late = trick.payload("accept_late", bool)
    return commit_event("end_day", request_id, revision, {"accept_late": accept_late}, close_day)


HIGHLIGHT_LIMIT = 4
STRONG_MATCH = 85
FAIR_MATCH = 50
DAWN_AP = 6


def resolve_replies(
    conn: sqlite3.Connection, run: int, day: int, catalog: dict[str, Any]
) -> tuple[list[dict[str, str]], list[str]]:
    queue = conn.execute(
        """SELECT c.id, c.visitor, d.match, v.best_scene FROM ledger_lines l
        JOIN commissions c ON c.run=l.run AND c.id=l.source
        JOIN dreams d ON d.run=c.run AND d.commission=c.id
        JOIN visitors v ON v.run=c.run AND v.visitor=c.visitor
        WHERE l.run=? AND l.day=? AND l.kind='Delivery' AND c.status='delivered'
        ORDER BY l.id""",
        (run, day),
    ).fetchall()
    replies = []
    discoveries = []
    for row in queue:
        visitor = row["visitor"]
        bands = catalog["visitors"][visitor]["replies"]
        band = 0 if row["match"] >= STRONG_MATCH else 1 if row["match"] >= FAIR_MATCH else 2
        text = bands[band]
        best = row["best_scene"]
        if best is None or band < bands.index(best):
            best = text
        conn.execute(
            "UPDATE visitors SET last_reply=?, best_scene=? WHERE run=? AND visitor=?",
            (text, best, run, visitor),
        )
        conn.execute(
            "UPDATE commissions SET status='resolved', reply=? WHERE run=? AND id=?",
            (text, run, row["id"]),
        )
        discovery = next(k for k, v in catalog["discoveries"].items() if v == visitor)
        if conn.execute(
            "INSERT OR IGNORE INTO discoveries VALUES (?,?,?,?)", (run, discovery, day, row["id"])
        ).rowcount:
            discoveries.append(discovery)
        replies.append({"visitor": visitor, "text": text})
    return replies, discoveries


def highlight_visitors(
    conn: sqlite3.Connection, world: sqlite3.Row, catalog: dict[str, Any], eligible: list[str]
) -> None:
    run, day = world["id"], world["day"] + 1
    featured = json.loads(
        conn.execute("SELECT last_featured FROM town WHERE run=?", (run,)).fetchone()[0]
    )
    table = list(catalog["visitors"])
    rotation = (world["seed"] + day) % len(table)
    tied = [v for v in table[rotation:] + table[:rotation] if v in eligible]
    selected: list[str] = []

    def add(visitor: str) -> None:
        if visitor in eligible and visitor not in selected and len(selected) < HIGHLIGHT_LIMIT:
            selected.append(visitor)

    change = conn.execute(
        "SELECT visitor FROM town_news WHERE run=? ORDER BY sequence DESC LIMIT 1", (run,)
    ).fetchone()
    if change:
        add(change["visitor"])
    celebration = conn.execute(
        """SELECT destiny FROM years
           WHERE run=? AND json_extract(snapshot,'$.ledger[#-1].day')=?
           ORDER BY cycle DESC LIMIT 1""",
        (run, world["day"]),
    ).fetchone()
    if celebration:
        for visitor in eligible:
            if catalog["visitors"][visitor]["domain"] == celebration["destiny"]:
                add(visitor)
                break
    remaining = [v for v in tied if v not in selected]
    if remaining:
        add(min(remaining, key=lambda v: featured.get(v, 0)))
    delivery = conn.execute(
        """SELECT c.visitor, r.slots FROM ledger_lines l
        JOIN commissions c ON c.run=l.run AND c.id=l.source
        JOIN dreams d ON d.run=c.run AND d.commission=c.id
        JOIN recipes r ON r.run=d.run AND r.id=d.recipe
        WHERE l.run=? AND l.kind='Delivery' ORDER BY l.id DESC LIMIT 1""",
        (run,),
    ).fetchone()
    if delivery:
        add(delivery["visitor"])
    trip = conn.execute(
        "SELECT source FROM ledger_lines WHERE run=? AND kind='Gather' ORDER BY id DESC LIMIT 1",
        (run,),
    ).fetchone()
    if trip:
        add(catalog["routes"][trip["source"]]["visitor"])
    if delivery:
        motifs = {catalog["ingredients"][item]["motif"] for item in delivery["slots"].split(",")}
        for visitor in tied:
            if catalog["visitors"][visitor]["required"] in motifs:
                add(visitor)
    for visitor in tied:
        add(visitor)
    featured.update(dict.fromkeys(selected, day))
    conn.execute(
        """UPDATE town SET highlights=?,last_featured=?,
                    cursor_utc=CASE WHEN ?=1 THEN ? ELSE cursor_utc END WHERE run=?""",
        (
            json.dumps([f"{day}{v}" for v in selected]),
            json.dumps(featured),
            world["day"],
            int(time.time()),
            run,
        ),
    )


def open_morning(
    conn: sqlite3.Connection, world: sqlite3.Row, catalog: dict[str, Any], ledger: dict[str, Any]
) -> None:
    run, day = world["id"], world["day"] + 1
    conn.execute(
        "UPDATE worlds SET day=?, gold=?,ap=?, phase='morning' WHERE id=?",
        (day, ledger["closing"], DAWN_AP, run),
    )
    conn.execute(
        "INSERT INTO days(run,day,opening,closed,bundle_claimed) VALUES (?,?,?,0,0)",
        (run, day, ledger["closing"]),
    )
    conn.execute(
        "UPDATE commissions SET status='expired' WHERE run=? AND status='available'", (run,)
    )
    conn.executemany(
        "UPDATE commissions SET late=1 WHERE run=? AND id=?",
        [(run, order) for order in ledger["warnings"]],
    )
    conn.execute(
        """UPDATE drafts SET commission=NULL,slots='' WHERE run=? AND commission IN
        (SELECT id FROM commissions WHERE run=? AND status IN ('resolved','expired','declined'))""",
        (run, run),
    )
    conn.execute(
        """UPDATE drafts SET selection='',scene='04' WHERE run=? AND (
           scene IN ('02','03','22','23') OR
           (scene IN ('17','18','20') AND commission IS NULL AND slots='' AND selection=''))""",
        (run,),
    )
    carried = {letter["visitor"] for letter in ledger["outstanding"]}
    eligible = [v for v in catalog["visitors"] if v not in carried]
    conn.executemany(
        """INSERT INTO commissions(run,id,visitor,due_day,status,late)
                     VALUES (?,?,?,?,'available',0)""",
        [(run, f"{day}{v}", v, day) for v in eligible],
    )
    highlight_visitors(conn, world, catalog, eligible)


def close_day(
    conn: sqlite3.Connection, profile: sqlite3.Row, fields: dict[str, Any]
) -> dict[str, object]:
    run, day = profile["current_run"], profile["day"]
    world, catalog, letters = current_letters(conn)
    if day == 1 and not any(
        letter["id"] == "1ORI" and letter["status"] == "delivered" for letter in letters
    ):
        raise Fail("Finish Orion's lesson first.")
    if world["phase"] != "night":
        raise Fail("You cannot do that in this part of the day.")
    ledger = read_ledger(conn, day)
    if ledger["warnings"] and not fields["accept_late"]:
        raise Fail("Review the late fees before ending the day.")
    overhead = ledger["overhead"]
    require(not ledger["closed"] and ledger["closing"] == world["gold"] - overhead)
    conn.execute(
        """UPDATE days SET closed=1,closing=?,overhead=?,waived=? WHERE run=? AND day=?""",
        (ledger["closing"], overhead, ledger["waived"], run, day),
    )
    lines = [(run, day, "Overhead", -overhead, 0)]
    if world["ap"]:
        lines.append((run, day, "Unused AP", 0, -world["ap"]))
    lines.append((run, day + 1, "Dawn", 0, DAWN_AP))
    conn.executemany(
        """INSERT INTO ledger_lines(run,day,kind,source,gold_delta,ap_delta,stock_delta,detail)
                         VALUES (?,?,?,'end_day',?,?,'[]','{}')""",
        lines,
    )
    replies, discoveries = resolve_replies(conn, run, day, catalog)
    open_morning(conn, world, catalog, ledger)
    morning = resume(conn, run, ranked=True)
    return {
        "summary": morning["summary"],
        "closedDay": day,
        "balance": ledger["closing"],
        "replies": replies,
        "letters": morning["letters"],
        "changes": {
            "gold": -overhead,
            "ap": DAWN_AP - world["ap"],
            "stock": [],
            "discoveries": discoveries,
            "trust": 0,
        },
    }


# pana:handlers (npm run trick:add inserts new handlers above this line)


if __name__ == "__main__":
    trick.run()
