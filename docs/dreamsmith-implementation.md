# Dreamsmith implementation specification

**The First Midnight**

Proposed engineering baseline for the Dreamsmith Pana Trick, 13 December 2026

A player should be able to mend the Loom, deliver Orion’s dream, close the ledger and reopen the Workshop at dawn with the correct balance. Build that path first. Extend the same save through a changing town, a first celebration and a second cycle. A player can finish with chat closed and without waiting for real time to pass.

## 1. What to build

The [current Manifest](../com.juanelojga.dreamsmith/manifest.json) declares one Query, `overview`. Its count includes every woven dream. Preserve that contract and the Trick ID `com.juanelojga.dreamsmith`. The target is 12 Queries including Overview, 24 Events and 38 illustrated scenes. Build on the existing scaffold.

| Milestone | A player can… | Evidence to advance |
| --- | --- | --- |
| M1. First morning | Finish Orion’s lesson, recover an interrupted weave and resume on day 2. | T01–T02, recovery from T07 and a keyboard pass |
| M2. Living Workshop | Serve repeat visitors, shop, explore and trace Rowan’s new chart to a delivery. | T03–T08, including chat changes |
| M3. Evolving town | Grow the Tree through play, see a recap and control optional stories. | T14–T15, T17–T19 and all pre-seal discoveries |
| M4. First Midnight | Forecast a destiny, celebrate twice and reopen both Book pages. | T09–T12 and T16 |
| M5. Demo readiness | Finish unaided across layouts, themes and input methods. | T01–T19 and the first-player study |

### How to use this document

The [application specification](dreamsmith-spec.md) governs the game. Its sections 3–7 define content and arithmetic, section 8 maps the [illustrated scenes](dreamsmith-pana-design.docx), and sections 9–12 define the [Handler contracts](dreamsmith-spec.md#9-pana-contracts), exact errors, tables, 44 player stories and release scenarios. Q, A, E and T numbers below refer to those contracts. Implement the tables as written except where a **proposal** below identifies a gap for review.

Use progress toward Midnight wherever the [early design](dreamsmith.md) shows seven nights. The Workshop continues after each celebration. Standalone builds, other festivals, multiplayer, cloud saves and unattended Workshop management remain outside this release.

## 2. Build order and dependencies

Each Handler is one end-to-end change. The rows give a suggested integration order within each milestone. Complete one Handler at a time. Extend earlier reads when their data becomes available. Keep unfinished interactions out of the playable path until their Handler exists.

| Stage | Handlers in build order | Depends on and delivers |
| --- | --- | --- |
| M1. Open | Q01 `overview` (existing), Q02 `workshop`, Q10 `receipt`, A01 `new_game` | Preserve legacy counts. Start, replace and recover a save. |
| M1. Meet | A02 `repair_loom`, Q03 `commission`, A03 `ask_clue`, A04 `decide` | Active save. Reveal Orion and reserve a place. |
| M1. Weave | Q04 `supplies`, Q05 `preview`, A11 `save_draft`, A12 `weave` | Accepted letter and stock. Compare, resume and commit once. |
| M1. Close | A05 `phase`, A13 `deliver`, Q08 `ledger`, A14 `end_day` | Crafted letter. Record the fee and open dawn. |
| M2. Supply | A06 `gather`, A07 `buy`, A08 `claim_bundle`, A09 `barter` | Independent dawn and Q04. Restore stock and track costs. |
| M2. Remember | Q06 `journal`, A10 `pin_recipe` | A12 and A14 supply recipes and replies. A06 adds visits. |
| M3. Town | Q11 `town`, A17 `advance_town`, A18 `acknowledge_town`, A23 `pause_town` | A06 and A13 start stories. A14 ranks offers. |
| M3. Consent | Q12 `story_context`, A19 `story_settings`, A20 `story_choice` | Owner and current letters. Manage permitted context. |
| M3. Stories | A21 `offer_story`, A22 `quest`, A24 `invite_story` | Q12 and Q05. Validate content before enabling invitations. |
| M4. Celebrate | Q07 `forecast`, Q09 `book`, A15 `seal_year` | Cycle progress, Q08, Q11 and A14 settlement. Archive and continue. |
| M5. Controls | A16 `preferences` | Q02 defaults. Persist controls across replacement. |

Implement accessible defaults in M1. A16 can proceed as soon as Q02 exists. Settlement, milestone grants and discovery writes belong to the Events that earn them, even before later screens display them. This keeps a Workshop created during M1 usable in M4.

## 3. Persistence and ownership

Use the [schema in section 10](dreamsmith-spec.md#proposed-sqlite-schema) for column types, keys and constraints. Python 3.12 owns all mechanical decisions. The GUI and Pana submit choices. They never supply gold deltas, match scores, elapsed time or a chosen result that bypasses recalculation.

| Lifetime | Records | Invariant |
| --- | --- | --- |
| Installation | profile, receipts, dreams, years | One profile at revision 0 initially. At most one active world. Count legacy dreams and retain completed pages. |
| Workshop | worlds, stock, visits, visitors, commissions, recipes, discoveries, drafts | Scope every lookup to the active run. Each Commission has at most one dream. Reuse an ordered recipe within that run. |
| Day and cycle | days, ledger_lines, cycles | One open day per active run. Post every transfer exactly once. Store raw influence, distinct routes and grants earned this cycle. |
| Town | town, town_news | Persist sequence, cursor, pending count, active threads, landmarks and the day’s ranked letters. |
| Owner choices | storytelling, story_choices, stories | Keep personal context separate from settings, authored replies, checkpoints and the Book. |

### Install, reopen and replace

Keep migration 1 intact. Append migration 2 with the proposed tables, nullable additions to dreams, indexes and the empty profile. Insert all association fields for new dreams. Leave historical rows unassigned. Reopen a version 1 database with two dreams twice and expect count 2, no active Workshop and no Book entries. Append any subsequent schema changes as new migrations.

A01 allocates a positive run ID, uses it as the seed and sets day and cycle to 1. Start in morning with 120 G, 6 AP, zero trust, a broken Loom and two each of MOO, MEL, OCE, PEA, LAU and BUD. Log the starting stock and AP. Use 120 G as opening balance so the ledger cannot count it twice.

Replacement requires a displayed review and explicit confirmation. Retire the old run, remove editable and personalized data, switch the profile and initialize the new run in one transaction. Keep settings, lifetime count and archived pages. Never infer replacement from a failed read.

### Content compatibility

Pin a read-only catalog version to each world. Validate 25 ingredients, eight visitors, 12 ordered pairs, three routes, six domains and 25 discovery IDs. Check vector length, prices, motifs, grants and illustration references. Preserve older readers. An unreadable save offers Retry and leaves the data intact.

## 4. Writes, refresh and recovery

The [shared Python helper](../com.juanelojga.dreamsmith/backend/pana_trick.py) already opens a transaction with a write lock and rolls back on exceptions. Use one such transaction per Event. Read related rows through that connection. Calling another Handler during a write would open a second transaction.

### One intent, one result

1. **Capture the review.** Finish any pending checkpoint first. Read the latest revision, show the actual costs and consequences, then bind one fresh request ID to the confirmed fields and revision. Disable conflicting controls immediately.
2. **Validate the caller and input.** Read typed Event fields and raw Query strings. Convert numeric Query values with `trick.param(key, int)`. Restrict private access before revealing receipts. Apply [E00–E40](dreamsmith-spec.md#exact-business-errors) verbatim through `Fail`. Preserve the helper’s field errors.
3. **Find the receipt.** For the same request ID, Event and typed input return the original success, even after later writes. A changed ordinary request fails E02. See the privacy rule in section 8 and the proposed A24 exception in section 13. A new request with an old revision fails E03.
4. **Commit together.** Check world, unlocks, phase, references and Event rules in contract order. Recompute the result. Write all changes and the receipt, increasing the profile revision once except for A17 and A18. A failure leaves no transfer, receipt or revision change.

### Lost responses and stale reads

| Observation | Required response |
| --- | --- |
| The Handler returned a business error | Keep the draft and show the exact message. Refresh after E03 and require review. |
| Transport failed after submit | Freeze spending. Call Q10 with the original ID. On a hit, show that outcome and refresh authoritative state. |
| Q10 missed | If the revision still matches, retry the unchanged intent once. If still uncertain, offer Check again. A new launch reads the save without resubmitting. |
| Chat changed the Workshop | Retain local edits. Offer Load saved or Review my draft. Discard old-run edits on replacement. |

**Proposal for concurrent reads.** Tag each read with its run, revision and local selection generation. Discard an older preview when the player has edited again, even at the same revision. Compare town sequence separately. A stale receipt confirms a past result and cannot replace newer visible balances.

## 5. M1 walkthrough and acceptance

Use Orion’s suggested recipe on a fresh installation. The same walkthrough on a migrated save increases the lifetime count by one. These expected values are independent checks for the Mock SDK, real Handlers and built Trick.

| Player action | Handler behavior | Observable result |
| --- | --- | --- |
| Open and start | Q02 returns a null summary. A01 starts the Workshop. | Scene 02 shows 120 G, 6 AP and the broken Loom. |
| Mend and meet | A missed ring is local. A02 grants L01. A04 accepts 1ORI and saves the clue. | Two counter places remain. Declining the lesson fails E11. |
| Fill three sockets and leave | A11 saves `MEL,MOO,LAU,-,-`. Q02 restores the draft. | Q05 shows two empty sockets and no match or debit. |
| Restore Orion’s suggestion | Add OCE and PEA. Q05 applies the five layer bonuses with reactions disabled. | Traits 99/45/52/35/27/10/100. Weighted difference 68 over 9 gives 92%. |
| Confirm twice and reopen | A12 consumes five units and 1 AP once. Recover through Q10 if interrupted. | One crafted dream, 5 AP, 120 G. Each used jar has one left. BUD has two. |
| Begin night and deliver | A05 opens night. A13 credits 99 G, applies +8 trust and records 92 Harmony influence. | Balance 219 G. The letter is delivered. The reply waits for dawn. |
| Close and continue | Q08 projects zero overhead. A14 resolves Orion, grants C01 and opens day 2. | 219 G, 6 AP, telescope, map, stall and eight eligible visitors. The cycle has one delivery. |

### Phase and checkpoint rules

A player can move from morning to afternoon or enter afternoon by gathering or weaving. Enter night from afternoon. The lesson requires a crafted dream before night and delivery before closing. Allow a return to afternoon until the first delivery that night. Derive this lock from today’s deliveries so it survives reload.

Checkpoint both stations after 500 ms idle, on departure and before returning to title. Map transient overlays back to the stable parent scene. Keep scroll, focus, filters and Undo local. A failed checkpoint leaves Save & return open. Never undo a paid Event. Clear only the committed draft or work whose letter has closed.

## 6. M2 rules for a working Workshop

### One calculation for comparison and commitment

Use one Python calculation for Q05 and A12. Parse exactly five comma-separated Slots. Count repeated IDs before checking stock. A dash means empty. An empty order permits practice with no match or payout. A partial or unaffordable preview succeeds and reports the first reason commitment would fail.

Compute in integer hundredths. Start stability at 20 and other traits at zero. Multiply the associated trait in each layer by 1.35 in the order nostalgia, adventure, serenity, imagination and stability. After the lesson, apply matching ordered reactions at each adjacency, including overlaps. Round halves away from zero, then clamp each trait to 0–100. Mask unknown reaction names and deltas until commitment.

For a complete letter, subtract the weighted mean absolute deviation from 100. Critical traits weigh two. Subtract 15 for a missing required motif and 20 for a forbidden motif, each at most once. Clamp and round once. Standard letters require stability of at least 20. Experimental letters waive only that check.

| Rowan’s order after the tutorial | Stability | Match | Fee | Trust |
| --- | --- | --- | --- | --- |
| MOO, OCE, ORC, MEL, STA | 38 | 88% | 138 G | +8 |
| OCE, MOO, ORC, MEL, STA | 28 | 84% | 134 G | +4 |

A12 checks acceptance, completeness, stock, AP and stability again. Commit the dream, recipe, discoveries, stock and ledger together. Mask each unearned reaction in the first recipe above. Search only known journal entries. Pinning affects display order. Loading copies the recipe, marks shortages and reserves nothing.

For a blocked standard weave, evaluate stocked replacements one socket at a time. Prefer legal stability, then highest match, then lowest ingredient ID. Show a free comparison before applying a change. If none works, retain the other sockets and link to a source.

### Supply and recovery

Each trip spends 2 AP. Pick the bonus at index (run seed + day + prior paid visits on this route) modulo four. Grant it with the guaranteed item and increment visits together. In run 4 on day 3 the first Sea visit grants OCE and PEA. Opening the map never advances that index.

Buy 1–99 regular units in full. A single STA takes 120 G to 102 G. At zero gold after the lesson, grant one of each common once per day, including at night. Open the Market of Memories on the first trip or second delivery. Exchange one PEA for one ECH once per cycle. Log AP and materials separately from gold.

## 7. Ledger, replies and the evolving town

### Deliver and close

A13 accepts one crafted letter at night. Use base fees of 70 G for routine, 100 G for personal or experimental, and 150 G for luxury. Pay the tier base times (0.5 + match / 100) times the late factor, rounded once. Use 0.9 for late work and 1 otherwise. Apply +8 trust at 85 or above, +4 at 70–84, zero at 50–69 and −3 below 50. Clamp to 0–100 and show the actual delta. Store the payout, influence and source dream, then queue the reply. Delivery frees a place, but acceptance resumes at dawn.

Share one close operation between A14 and A15. Q08 projects the same calculation without writing. For Rowan’s on-time 88% example after the waiver, 120 G plus 138 G less 5 G leaves 253 G. Carrying his crafted dream across two closes pays 124 G once.

1. **Review.** List unfinished letters, both fee amounts and any newly late work. Missing acknowledgement fails E29. Return leaves the ledger open.
2. **Settle.** Expire untouched offers. Carry accepted and crafted letters and mark late once. Waive the first two closes, then charge at most 5 G without debt. Record overhead and unused AP.
3. **Resolve.** Apply queued replies in delivery order and grant each first reply once. Keep the strongest earned visual. Include this dawn’s replies in a celebration snapshot before moving to the next cycle.
4. **Open dawn.** Carry closing gold forward, grant 6 AP and join the day number and visitor code to form IDs for visitors without carried letters. Rank up to four highlights by the [campaign rules](dreamsmith-spec.md#3-campaign). Persist the list for the day. Enforce three accepted or crafted letters across days.

### Two clocks in M3

Q11 reads the town. Start its cursor at Orion’s first reply. Before a post-lesson trip, delivery or celebration, settle elapsed intervals inside the same transaction. Start the action’s visible change immediately. Keep its cause ID so a visitor’s window, route detail or landmark can lead back to the originating action.

**Proposal for active play.** Give each cause a distinct occurrence. Each ambient step advances the oldest unfinished thread. When a new player action starts a thread, also advance the oldest earlier thread once. For example, visiting the Sea places a buoy, then delivering a dream grows the jetty and lights the recipient’s window. Both changes are player-driven. Playtest this extra step against the original one-step pace.

## 8. Elapsed time and optional Pana stories

### Bound the return recap

Take host UTC seconds inside the transaction. Divide nonnegative elapsed seconds by 7,200, discarding the remainder only for the interval count. Advance the cursor by every complete interval. Apply at most three unseen ambient steps in total. Keep the fractional time. When no thread is pending, advance the cat sequence. Ambient steps can change scenery, hints and invitations. They cannot change resources, deadlines, drafts or destiny.

| Situation | Expected behavior |
| --- | --- |
| 119 minutes, 120 minutes, one week from a fresh cursor | Apply 0, 1, 3 steps respectively. Hourly calls and a single return produce the same recap. |
| A18 receives the displayed sequence while another step is due | Settle first. Acknowledge only through the displayed item. Keep later items pending. Reset the allowance when fully caught up. |
| Clock goes backward or A23 pauses elapsed changes | Never rewind. Preserve pending news. On resume reanchor without backfill. Player-driven changes still work. |

A17 and A18 validate revision and write receipts without raising the Workshop revision. Use the town sequence for news. At the cap, reconcile elapsed time before acknowledgement so a week away cannot generate a second batch immediately.

### Owner consent and authored fallback

Leave stories off. Require the owner role for Q12 and A19–A24, including A23. With consent, Q12 offers current facts, approved labels, valid reasons, known goals, consent version and expiry. Default to the local picker. A one-use choice expires on cancellation, turn end, use or 15 minutes. Ignore expired choices in read-only Queries and remove them on the next related Event.

Reserve one automatic attempt per day through A24. Only a new live reservation may send a neutral order ID through `notify`. Never notify on recovery, refresh or replay. A21 is agent-only. Check version, expiry, status, plain text up to 320 characters per field, valid reason, five feasible ingredients, stability and goal. Keep one overlay per letter. A22 never accepts a Commission. Evaluate followed goals against the delivered dream and award only a visual and authored thanks.

For A19–A22 keep minimal acknowledgements without private input. Check owner before replay. Matching ID and Event return that acknowledgement. Disable or forget cancels dependent work. Keep generated prose and preferences out of shared responses, logs and Book pages. Failed or absent stories always leave the original request playable.

## 9. M4 forecast and celebration

### Cross each threshold once

Apply grants immediately in A06 or A13. Count Orion in cycle one. Root the Tree after three deliveries or two distinct routes and grant SEC, SEE and PRO. Bloom after five deliveries or all three routes and grant MID. Persist each threshold once per cycle. Waiting, revisiting one route or leaving a ready Tree overnight cannot trigger extra grants.

Track delivery influence by visitor domain. Also add half the match to the most common ingredient domain if different, breaking ties by earliest socket. Store half points exactly and cap only the scored contribution at 100 per domain.

### Q07 and A15 share the same calculation

Read the shared root, then two items and a motif for each of Growth, Discovery and Renewal, then emphasis. Keep partial fits editable and omit the winner until complete. Use the root three times in scoring and once in the seven-unit spend. Allocate town supplies first, then count required Vault copies. Town supplies remain unavailable to ordinary weaves.

| Contribution | Exact rule before comparison |
| --- | --- |
| Affinity, 60% | Per branch sum raw imagination, adventure or serenity respectively. Clamp that sum divided by 60 to 0–1. Each matching ingredient contributes 20 points to its domain. The motif gives its domain 20 plus 20 times fit. Average the three branch totals per domain. |
| Prior influence, 25% | Apply the capped cycle total for each domain. A 92% Orion delivery adds 23 to Harmony. |
| Alignment, 15% | Give 100 to the emphasized motif’s domain and zero elsewhere. Prefer that domain among tied leaders, then use the published domain order. Round only for display. |

With free supplies, use MOO, then BUD and IDE with Seed, OCE and KTE with Sea, PEA and LAU with Silence. Emphasize Discovery. With zero prior influence Discovery wins 31 to Harmony’s 24. Orion’s suggested dream changes Harmony to 47. Both paths cost zero Vault units, AP and gold before ordinary overhead.

At night, A15 rechecks readiness, completeness, stock, late acknowledgement, expected winner and confirmation. Reject a changed winner with E31. In one transaction consume supplies, add Y01, settle the day, archive the page and start the next cycle. A retry returns that same page. A normal End day preserves readiness.

## 10. The continuing world and the GUI

### What survives Midnight

Freeze the Book page after final replies and overhead, before new allowances and offers. Include cycle, illustration, authored replies, earned details, recipes, discovery IDs, ledger, balance, forecast and emphasis. Select the best dream delivered this cycle by match, payout, then earliest dream ID. A route-only cycle shows its three routes. Q09 lists newest first for entry 0 and reads a frozen page by positive ID.

**Book format 1.** See the [two example pages](../com.juanelojga.dreamsmith/tests/book.json). Q09 lists only the five columns `id, run, cycle, destiny, emphasis` in descending entry ID order. Store the remaining fields in `years.snapshot` with `format_version = 1`. Each page uses catalog 1 for the illustration key (a domain), translated names and authored reply text. Record replies in delivery order, with the closing letter last. Keep only public town details. Freeze each day's ledger totals and ordered transfers (kind, public source ID and signed gold, AP and stock changes), the final balance, ordered forecast vectors and tie reason. Record the winning delivered dream with its visitor and payout, or null and the three route IDs. The response combines the five columns with those saved fields. Its revision belongs to the current profile.

Keep stock, trust, recipes, knowledge, carried work, settings, preferences, landmarks and active threads. Increment day and cycle. Reset deliveries, distinct routes, influence, barter, Tree progress, reserve and Tree draft. Preserve earned inventory. A repeated destiny adds windows to its landmark. Record the win count. Continue from scene 29 into the same Workshop.

### Scene ownership

At 375 px stack the sockets, show a single Book page and name station choices. On desktop use facing pages and a side-by-side Loom. The host owns Back and the composer.

Use the [scene index](dreamsmith-spec.md#scene-index-and-interaction-contract) for individual controls and component IDs. Compose shared Svelte views around one reactive store. The typed API owns SDK calls. Keep the last confirmed response, local edits and pending request separate.

| Scenes | View responsibilities | Main reads |
| --- | --- | --- |
| 01–05, 31–38 | Opening, tutorial, Workshop, stations, Pause, guide, settings, recovery and responsive layout | Q01–Q03, Q09–Q12 |
| 06–07, 22–24 | Correspondence, dialogue, delivery, fee review and close | Q02–Q03, Q08, Q12 |
| 08–11, 25 | Routes, gathering result, Vault, stall and barter | Q04, Q11 |
| 12–21 | Grimoire, search, Loom, comparison, missing stock and confirmation | Q03–Q06, Q12 |
| 26–30 | Tree, emphasis, forecast, morning and Book | Q04, Q07–Q09, Q11 |

Use `skeleton` and a spoken opening status, `emptystate` with a next step, persistent `banner` with Retry, then named controls. Retain the last good view on refresh. Use `dialog` or `bottomsheet` for edits and `alertdialog` for consequential choices. Focus Keep playing on replacement. Escape dismisses the top overlay first.

Refresh on successful Events, matching `mano-trick-data-changed`, visibility and every ten seconds while visible. Suspend hidden polling. Reconcile due town changes on resume before showing the recap. Preserve focus and scroll on unchanged data.

## 11. M5 verification and release criteria

### Four test boundaries

| Boundary | What a passing test proves | What still needs another check |
| --- | --- | --- |
| Python via `trick.call()` | Reopen legacy data, compare literal scores, test every E00–E40 rejection and verify rollback through public Queries. | Host routing and rendering |
| Host through `scripts/run.sh` | Call every Manifest entry with real environment fields. Verify caller role, string conversion, malformed fields and one JSON reply on stdout. | Interaction and persistence across screens |
| Svelte store and App with Mock SDK | Match fixture replies and errors. Exercise loading, empty, failure, success, double tap, stale previews, conflict review, focus and retry. | SQLite and built layout |
| Built Trick with real Handlers | Complete a save, mutate through chat-equivalent Events and reload. Capture light and dark at 375 px and desktop with chat open and closed. | First-time comprehension and deployed host behavior |

Use [the release scenarios](dreamsmith-spec.md#12-acceptance) as independent expected values. Test T04 at stability 19 and 20. In T09 expect closing gold of 219, 383, 517, 565, 639 and 788 over six days. Verify eight dreams, all 12 reactions, all 25 discoveries and Orion as best dream. Run all six destiny fixtures, both tie cases, an empty Vault finish and two celebrations in one Workshop.

### Accessibility and player study

Exercise all 38 scenes at up to 200% text scale. Complete the lesson by keyboard, touch and pointer. Provide named controls for painted objects, alternatives to dragging, still transitions, captions, visible focus and text for every color cue. Keep the primary action above the composer. Restore labels, volumes, scale, reduced motion and four distinct shortcut keys on reopen.

Recruit ten first-time players, five per initial layout. Ask them to reach Midnight without coaching. Include a chat-closed completion on each layout. Count all starters, including restarts and dropouts. Require at least eight independent dawns and seven unaided Book visits. Aim for a median of 45 to 90 active minutes among finishers. Ask what changed in Rowan’s harbor, why the forecast won and how to pause or forget. Retest repeated misunderstandings.

## 12. Implementation checklist and open decisions

### Complete each Handler through the player’s view

Use the [repository workflow](../AGENTS.md) and [Pana references](agents/platform.md). Add each new Handler with `npm run trick:add` and the Dreamsmith ID. Preserve generator markers. Use `--no-gui` for A21. Keep the shared helper intact. Use SQL placeholders, Python standard library code and the existing Manifest version.

Finish the typed API where applicable, Mock SDK, chat instructions, public tests and corresponding screen state before starting the next Handler. Keep user text as text and preserve Pana component markup, ARIA and data attributes. Build from Svelte and include generated GUI output with its source.

Pana resolves ambiguous references before spending. “What if I swap these?” calls Q05. “Buy one Stardust for 18 gold” calls A07 once at the reviewed revision. “Celebrate Midnight” first shows Q07 and Q08. Require explicit confirmation for the exact weave, replacement, late fee or seal. A new intent or changed revision cancels a previous approval.

### Proposed resolutions to review before implementation

| Gap | Proposed decision and acceptance check |
| --- | --- |
| Q10 can replay an A24 reservation | Restrict A23 and A24 receipts to the owner. Use the delivery rule in section 13 to prevent repeat notifications. |
| A read sees expired consent | Q12 filters expired rows without writing. A21 rejects the expired version. A later Event removes the rows. |
| A later player action starts a new thread | Test the extra player-driven step in section 7. Confirm that a player who never waits can reach the jetty and that the recap contains only ambient news. |
| A new run reuses a day and letter ID | Scope every selection and queued read to its run. An old 1ORI draft must never enter the new Workshop. |

### Platform checks and completion

Verify whether the deployed host supports an owner-approved Routine and a permitted suggestion without exposing its source. Until verified, use return-time settlement and the local picker. Validate Back, composer clearance, refresh and audio activation on the host. Obtain authorization before asking Pana about unresolved platform behavior.

Run `npm run check`, `npm test` and `npm run verify`. Preview the built Trick through `npm run trick:preview -- com.juanelojga.dreamsmith`. Record results by milestone, screenshots, remaining failures and study outcomes. Passing the read-only scaffold checks establishes only the starting point.

## 13. Proposed contract clarifications

These proposals fill gaps between the storage model and the public replies. Review them before implementing the affected Handler. They keep the existing Handler names and input fields.

### M1 and M2. Keep comparisons reproducible

For Q05, return the first applicable A12 business error as the exact text of `reason`, with null when weaving is legal. Keep the match for complete short-stock previews. Return each missing item once with its deficit. For example, a draft with three MOO and one owned MOO reports a deficit of two. A free preview never changes the count.

Keep one local draft per Workshop across practice and letter comparisons. Undo restores the previous five sockets, including after a swap or restoring Orion’s suggestion. A stocked alternative needs a spare copy after counting the other four sockets, even when another ingredient is short. Rank by legal stability, then match when available, then ascending ingredient ID. Return one-based socket numbers and signed layer bonuses in hundredths.

For Q06, include the ordered Slots and recorded dream IDs for each recipe. When a visitor is selected, compare recipes through Q05 on demand. Cache by run, revision, Commission and Slots. A changed selection cancels pending comparisons. In Best match order break ties by earliest dream ID.

### M3. Separate town news from story invitations

| Missing distinction | Proposed representation | Observable check |
| --- | --- | --- |
| Player actions and elapsed time can advance the same story | Store an origin of `play` or `ambient` on each town news row. Expose the origin in Q11 changes. | A trip followed by two elapsed steps leaves two recap items. All three steps remain in history. |
| The map has never opened | Use zero for the inactive cursor. Gate settlement on Orion’s resolved reply. | A week before completing the lesson produces no ambient backlog. |
| A24 can return a replayed success | Keep the receipt immutable. Add a boolean `replayed` to direct A24 replies only. Set it to true on a receipt hit. Treat Q10 as recovery. | Only a direct, reserved, first response may notify. Losing that response can skip the story. Retrying cannot send it twice. |

### M4. Archive a carried dream in the correct cycle

Use delivery day for the best-dream competition and influence. Use weave day for ingredient and AP debits. If a dream is woven in cycle one and delivered in cycle two, the first page shows its cost and the second shows its fee. Reopening the first page still shows its original closing balance. No reply, recipe or debit is recreated when reading the Book.
