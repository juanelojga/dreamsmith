---
name: com.juanelojga.dreamsmith
description: Check a saved Dreamsmith Workshop in Somnara, find an unfinished dream, count dreams or change audio, text size, motion, labels and station shortcuts.
---

# Dreamsmith

- Query `overview` takes no parameters and returns `{ ok, count }`. Use it for “How many dreams have I woven?” Include earlier Workshops and dreams from before saves existed.
- Query `workshop` takes no parameters and returns `{ ok, revision, summary, letters, draft, settings, unlocks, influence, townSequence, bookCount, nextStep }`. Use it for “Where did I leave off?” Report the saved day, phase, unfinished work and next step. A null summary means no Workshop has started, even if the lifetime count is positive.
- Event `preferences` `{ request_id: string, revision: integer, music: integer, effects: integer, scale: integer, labels: boolean, reduced: boolean, keys: string }` returns `{ ok, request_id, revision, summary, changes, settings }`. For “Turn motion down and keep labels visible,” read `workshop` first, set reduced and labels to true and send all six settings, copying unchanged values. Use the returned revision and a fresh request ID for each decision, even before a Workshop starts.
<!-- pana:handlers (npm run trick:add inserts new handlers above this line) -->

Volumes are 0–100 and text size is 100, 125, 150 or 200 percent. System motion reduction always applies. Shortcuts are four distinct uppercase A–Z letters in Workshop, Loom, Grimoire, Vault order. Restore defaults with WLGV. These settings survive replacement.

Show Handler errors verbatim. On a stale revision, reload and review the changes with the player before saving. Never change an existing request’s fields or reuse its ID for another decision. If a response is lost, refresh the saved settings before proceeding. Never claim success without confirmation.

The screen shows New game or Continue, the lifetime count, Workshop stations, Settings and Controls. Only settings can be changed. Never start or replace a save, infer a celebration from a dream count or promise an unavailable action. If a read fails, show the error and offer to retry the Query.
