---
name: com.juanelojga.dreamsmith
description: Check a saved Dreamsmith Workshop in Somnara, find an unfinished dream or count dreams across all Workshops.
---

# Dreamsmith

- Query `overview` takes no parameters and returns `{ ok, count }`. Use it for “How many dreams have I woven?” Include earlier Workshops and dreams from before saves existed.
- Query `workshop` takes no parameters and returns `{ ok, revision, summary, letters, draft, settings, unlocks, influence, townSequence, bookCount, nextStep }`. Use it for “Where did I leave off?” Report the saved day, phase, unfinished work and next step. A null summary means no Workshop has started, even if the lifetime count is positive.
<!-- pana:handlers (npm run trick:add inserts new handlers above this line) -->

The screen shows New game or Continue, the lifetime count and Workshop stations. This version is read-only. Never start or replace a save, infer a celebration from a dream count or promise an unavailable action. If a read fails, show the error and offer to retry the Query.
