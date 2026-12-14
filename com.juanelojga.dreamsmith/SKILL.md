---
name: com.juanelojga.dreamsmith
description: Check a saved Dreamsmith Workshop in Somnara, recover a lost reply, find an unfinished dream or count dreams across all Workshops.
---

# Dreamsmith

- Query `overview` takes no parameters and returns `{ ok, count }`. Use it for “How many dreams have I woven?” Include earlier Workshops and dreams from before saves existed.
- Query `workshop` takes no parameters and returns `{ ok, revision, summary, letters, draft, settings, unlocks, influence, townSequence, bookCount, nextStep }`. Use it for “Where did I leave off?” Report the saved day, phase, unfinished work and next step. A null summary means no Workshop has started, even if the lifetime count is positive.
- Query `receipt` takes `{ request_id: string }` and returns `{ ok, revision, found, event, result }`. For “Did that weave go through?” use the original ID, even before play. On a hit report the original outcome, then read `workshop` for the current balance. A miss has null event and result. Never guess an ID. A lookup alone never authorizes a retry. For a lost submission, retry only an available Event, once with the identical ID and fields after a miss at the same revision. Otherwise refresh and ask for review. If still uncertain, offer Check again. Story and town pause receipts require the owner. Respect minimal acknowledgements and never send an invitation from recovery or replay.
<!-- pana:handlers (npm run trick:add inserts new handlers above this line) -->

The screen shows New game or Continue, the lifetime count and Workshop stations. During recovery it keeps the selections visible and offers Check again if needed. This version is read-only. Never start or replace a save, infer a celebration from a dream count or promise an unavailable action. If a read fails, show the error and offer to retry the Query.
