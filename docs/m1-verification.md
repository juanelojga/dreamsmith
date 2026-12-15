# M1 verification · First morning

The [M1 walkthrough](dreamsmith-implementation.md#5-m1-walkthrough-and-acceptance) passed on the built Trick with Python 3.12 and isolated SQLite saves. Six browser runs reached day 2, reopened Orion’s reply in Correspondence and visited the map.

## Acceptance results

| Ticket | Verified behavior |
| --- | --- |
| [#19 · Deliver](https://github.com/juanelojga/dreamsmith/issues/19) | Hold spent nothing. Deliver freed a place, locked crafting, paid 99 G for 92%, added 8 trust and 92 Harmony and queued Orion’s reply. Tests cover trust limits, the earliest socket in a tied domain, the source dream, market access on delivery two and one grant per Tree stage at 3/5 deliveries or 2/3 distinct routes. |
| [#20 · Ledger](https://github.com/juanelojga/dreamsmith/issues/20) | The read-only projection matched settlement. Transfers showed AP and stock separately from gold. Closed entries stayed fixed. The first two closes waived overhead. After that, 120 G plus Rowan’s 138 G less 5 G closed at 253 G. A 2 G balance closed at zero. |
| [#21 · End day](https://github.com/juanelojga/dreamsmith/issues/21) | Orion’s delivery was required. Return and Escape left the night open. Confirmation covered only newly late letters. Untouched offers expired, carried work kept its place and unrelated drafts survived. Rowan’s 88% dream still paid 124 G after two late closes. Replies followed delivery order and a weaker repeat kept the strongest town detail without granting another discovery. |

The Handler tests cover E04, E06, E20, E11 and E29, shared validation, replay, stale revisions and rollback. The host tests invoke `scripts/run.sh`. A separate comparison of 152 public replies from Python and the Mock SDK found no mismatches.

## Browser walkthrough

| Browser and input | Width and theme | Save | Interruption |
| --- | --- | --- | --- |
| Chromium keyboard | 375 px dark, 1280 px light | Fresh, then version 1 | Lost replies after weave, delivery and close committed |
| Chromium keyboard, custom controls and 125% text | 375 px light, 1280 px dark | Fresh, then version 1 | Same three lost replies |
| WebKit touch | 375 px light | Fresh | Weave request lost before commit |
| Firefox pointer | 1280 px dark | Fresh | Normal connection |

- **T01** — Two reopens preserved counts of 0 and 2 before play. Neither save invented a Workshop. Changed volumes, labels, motion, text size and four shortcut keys survived both reloads. The audio sample showed a caption.
- **T02** — Mend the Loom, ask for the clue, accept, save three sockets and resume. Restoring the suggestion gave traits 99/45/52/35/27/10/100. Reopening after weaving showed 120 G, 5 AP and one additional dream. Delivery and close led to 219 G, 6 AP, one cycle delivery, C01, the telescope and the map, stall and journal unlocks. The town clock started at that first dawn.
- **T07 recovery** — Matching receipts returned the original result. Conflicting Slots gave E02. A missing receipt before commit led to one unchanged retry. The saved databases each contained one new dream and one delivery, with no duplicate charges or rewards.
- **Dawn** — Rowan, Orion, Clockmaker and Elara stayed highlighted after reload. All eight offers were accessible. Continue focused Morning replies. A separate 54% lesson opened the shutters, paid 73 G and also opened the town. A subsequent external Event advanced the morning and another replaced the Workshop. Each refresh retired the earlier receipt.

## Layout evidence

Run `npm run trick:preview -- com.juanelojga.dreamsmith` after building. These captures show the standalone GUI.

| View | 375 px light | 375 px dark | 1280 px light | 1280 px dark |
| --- | --- | --- | --- | --- |
| Delivery | [View](screenshots/a13/review-light-375.png) | [View](screenshots/a13/review-dark-375.png) | [View](screenshots/a13/review-light-1280.png) | [View](screenshots/a13/review-dark-1280.png) |
| Ledger | [View](screenshots/q08/ledger-light-375.png) | [View](screenshots/q08/ledger-dark-375.png) | [View](screenshots/q08/ledger-light-1280.png) | [View](screenshots/q08/ledger-dark-1280.png) |
| Late fees | [View](screenshots/a14/warning-light-375.png) | [View](screenshots/a14/warning-dark-375.png) | [View](screenshots/a14/warning-light-1280.png) | [View](screenshots/a14/warning-dark-1280.png) |
| Dawn | [View](screenshots/a14/dawn-light-375.png) | [View](screenshots/a14/dawn-dark-375.png) | [View](screenshots/a14/dawn-light-1280.png) | [View](screenshots/a14/dawn-dark-1280.png) |
| Visitors | [View](screenshots/a14/highlights-light-375.png) | [View](screenshots/a14/highlights-dark-375.png) | [View](screenshots/a14/highlights-light-1280.png) | [View](screenshots/a14/highlights-dark-1280.png) |

Additional local frames reserved 120 px below the phone view or 384 px beside the desktop view for chat. At 100% and 200% text, the actions were reachable inside the frame without horizontal page overflow. Back restored the viewed day, Transfers, scroll and focus even when the Ledger response was delayed.

`npm run format`, `npm run build`, `npm test`, `npm run check` and `npm run verify` passed. All 146 UI tests and 137 Python tests passed with no skips. Svelte reported zero errors and warnings.

These checks used local Events and a simulated chat area. Live Pana integration and the first-player study remain untested. The journal unlock is saved at dawn. Its interactive screen belongs to [M2](dreamsmith-implementation.md#2-build-order-and-dependencies).

## Standards

The independent reviews compared `fa31358` with `origin/main` at `9a2fdff`. Locations below refer to the reviewed code before corrections.

1. `Checkpoint.svelte:144` and `Recovery.svelte:51–54,100–107` let an old close hide newer replies, including when the old reply list was empty. [Recovery rules](dreamsmith-implementation.md#4-writes-refresh-and-recovery) require keeping the newest balances visible. A newer Workshop revision now retires outdated delivery and close notices.
2. `App.svelte:179–206,241–254` restored Back state before `Ledger.svelte:24–54` loaded. [Pana navigation §6](https://github.com/juanelojga/pana-system-design/blob/c7f4e4ad675303904c252173b8c78768625aefd6/docs/frontend.md#6-navigation-and-back) and the scene contract require restoring selection, scroll and focus. Back now waits for the selected Ledger page.
3. `dev/dawn.ts:161–173` kept an expired selection and `dev/ledger.ts:82–86` rejected Unicode decimal digits. The [Mock SDK rule](../.agents/skills/build-trick/REFERENCE.md#mock-and-skillmd) requires Python parity. The mock now clears the missing selection and accepts decimal digits across scripts.
4. `test_dawn.py` and `test_delivery_projections.py` used the wall clock for dawn. Both now patch time as required by [Pana testing §10](https://github.com/juanelojga/pana-system-design/blob/c7f4e4ad675303904c252173b8c78768625aefd6/docs/testing.md#10-backend-unit-tests).
5. **Judgment call, possible Duplicated Code.** `Checkpoint.svelte:26,177–194` and `Correspondence.svelte:25–27,159–175` both filtered `letter.highlighted && letter.status === 'available'` and rendered visitor buttons. Both now use `Highlights.svelte` with distinct focus IDs.

## Spec

1. **Partial.** `Recovery.svelte:106` advertised a journal destination before its Handler existed. [Build order](dreamsmith-implementation.md#2-build-order-and-dependencies) says “Keep unfinished interactions out of the playable path until their Handler exists.” The unlock remains and the message now points to available stations.
2. **Incorrect behavior.** `Checkpoint.svelte:144` and `Recovery.svelte` could hide current replies. “A stale receipt confirms a past result and cannot replace newer visible balances.” Tests now cover a later morning and a replacement Workshop.
3. **Incorrect mock behavior.** `dev/dawn.ts:161–173` could reopen scene 06 on an expired offer. “Resume at 04 when a selected object is no longer available.” The mock now returns to 04 and retains unrelated practice work.

The spec review found no scope creep.

Standards found five issues, including one judgment call. Spec found three. The stale receipt hiding the current morning was the most consequential issue on each axis. All findings were corrected and retested.
