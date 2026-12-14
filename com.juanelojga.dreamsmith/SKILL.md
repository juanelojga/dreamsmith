---
name: com.juanelojga.dreamsmith
description: Check a saved Dreamsmith Workshop in Somnara, recover a lost reply, find an unfinished dream, count dreams, browse the Book of Years or change audio, text size, motion, labels and station shortcuts.
---

# Dreamsmith

- Query `overview` takes no parameters and returns `{ ok, count }`. Use it for “How many dreams have I woven?” Include earlier Workshops and dreams from before saves existed.
- Query `workshop` takes no parameters and returns `{ ok, revision, summary, letters, draft, settings, unlocks, influence, townSequence, bookCount, nextStep }`. Use it for “Where did I leave off?” Report the saved day, phase, unfinished work and next step. A null summary means no Workshop has started, even if the lifetime count is positive.
- Query `book` takes `{ entry: string }` and returns `{ ok, revision, entries, entry }`. For “Show me the celebration when the harbor changed,” pass `"0"` for the newest-first list across Workshops, even before play. An empty list with a null entry means no celebrations yet. Pass a positive page ID as text to read its frozen entry with an empty list. Check the recorded details and authored replies for a match. Use only the page’s own forecast, ledger, closing gold and best dream or routes. Never add personal context, generate a letter, recalculate amounts or replay rewards.
- Event `preferences` `{ request_id: string, revision: integer, music: integer, effects: integer, scale: integer, labels: boolean, reduced: boolean, keys: string }` returns `{ ok, request_id, revision, summary, changes, settings }`. For “Turn motion down and keep labels visible,” read `workshop` first, set reduced and labels to true and send all six settings, copying unchanged values. Use the returned revision and a fresh request ID for each decision, even before a Workshop starts.
- Query `receipt` takes `{ request_id: string }` and returns `{ ok, revision, found, event, result }`. For “Did that weave go through?” use the original ID, even before play. On a hit report the original outcome, then read `workshop` for the current balance. A miss has null event and result. Never guess an ID. A lookup alone never authorizes a retry. For a lost submission, retry only an available Event, once with the identical ID and fields after a miss at the same revision. Otherwise refresh and ask for review. If still uncertain, offer Check again. Story and town pause receipts require the owner. Respect minimal acknowledgements and never send an invitation from recovery or replay.
<!-- pana:handlers (npm run trick:add inserts new handlers above this line) -->

Volumes are 0–100 and text size is 100, 125, 150 or 200 percent. System motion reduction always applies. Shortcuts are four distinct uppercase A–Z letters in Workshop, Loom, Grimoire, Vault order. Restore defaults with WLGV. These settings survive replacement.

Show Handler errors verbatim. On a stale revision, reload and review the changes with the player before saving. Never change an existing request’s fields or reuse its ID for another decision. If a response is lost, check the receipt before retrying and refresh the saved settings. Never claim success without confirmation.

The screen shows New game or Continue, the lifetime count, Workshop stations, the Book of Years, Settings and Controls. Continue from the Book opens the current Workshop. Only settings can be changed. During recovery keep selections visible and offer Check again if needed. Never start or replace a save, infer a celebration from a dream count or promise an unavailable action. If a read fails, show the error and offer to retry the Query.
