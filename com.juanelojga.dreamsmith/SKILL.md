---
name: com.juanelojga.dreamsmith
description: Check a saved Dreamsmith Workshop in Somnara, find an unfinished dream, count dreams or revisit celebrations in the Book of Years.
---

# Dreamsmith

- Query `overview` takes no parameters and returns `{ ok, count }`. Use it for “How many dreams have I woven?” Include earlier Workshops and dreams from before saves existed.
- Query `workshop` takes no parameters and returns `{ ok, revision, summary, letters, draft, settings, unlocks, influence, townSequence, bookCount, nextStep }`. Use it for “Where did I leave off?” Report the saved day, phase, unfinished work and next step. A null summary means no Workshop has started, even if the lifetime count is positive.
- Query `book` takes `{ entry: string }` and returns `{ ok, revision, entries, entry }`. For “Show me the celebration when the harbor changed,” pass `"0"` for the newest-first list across Workshops, even before play. An empty list with a null entry means no celebrations yet. Pass a positive page ID as text to read its frozen entry with an empty list. Check the recorded details and authored replies for a match. Use only the page’s own forecast, ledger, closing gold and best dream or routes. Never add personal context, generate a letter, recalculate amounts or replay rewards.
<!-- pana:handlers (npm run trick:add inserts new handlers above this line) -->

The screen shows New game or Continue, the lifetime count, Workshop stations and the Book of Years. Continue from the Book opens the current Workshop. This version is read-only. Never start or replace a save, infer a celebration from a dream count or promise an unavailable action. If a read fails, show the error and offer to retry the Query.
