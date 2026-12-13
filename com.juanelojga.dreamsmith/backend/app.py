"""Dreamsmith workshop handlers."""

from pana_trick import Result, Trick

MIGRATIONS = [
    "CREATE TABLE dreams(id INTEGER PRIMARY KEY)",
]

trick = Trick(MIGRATIONS)


@trick.handler("overview")
def overview() -> Result:
    with trick.db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM dreams").fetchone()[0]
    return {"count": count}


# pana:handlers (npm run trick:add inserts new handlers above this line)


if __name__ == "__main__":
    trick.run()
