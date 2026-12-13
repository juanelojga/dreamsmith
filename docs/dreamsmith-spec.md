# Dreamsmith — The First Midnight

**Application specification for the Pana Trick** · Design and engineering · 13 December 2026

**Target** `com.juanelojga.dreamsmith` · Single player · Seven fictional dates · 45–90 minutes

> On December 26 a cat watches you mend a broken Loom. Three days later a sailor sends back a chart with an island beyond the edge. On January 1 you can watch a boat sail there. Every step between the letter and the horizon should be something you can explain by pointing to a choice you made.

| Design the experience | Build the Trick | Verify the result |
| --- | --- | --- |
| [1. Vision](#1-vision) · [2. Play loop](#2-play-loop) · [3. Campaign](#3-campaign) | [9. Pana contracts](#9-pana-contracts) | [11. Player stories](#11-player-stories) |
| [4. Loom](#4-loom) · [5. Catalog](#5-catalog) · [6. Economy](#6-economy) | [10. Architecture and saves](#10-architecture-and-saves) | [12. Acceptance](#12-acceptance) |
| [7. Town and finale](#7-town-and-finale) · [8. Scenes](#8-scenes) | [13. Milestones](#13-milestones) | [14. Boundaries](#14-boundaries) |

## 1. Vision

### Problem and solution

Players who like relaxed optimization and narrative games need to understand what a recipe changes without having to look up a solution. Today the Workshop can only report how many dreams have been woven. Give players a customer to listen to, a reversible puzzle to explore and a town that remembers what they delivered. The first satisfying result must fit in one short session.

- **Discovery.** Turn the same Moonlight and Ocean ingredients around and see a different journey. A preview costs nothing.
- **Mastery.** Explain a match through the customer's words, the five positions and a visible breakdown. A low score still advances the story.
- **Stewardship.** Trade time against gold. Leave a way to finish even after a bad purchase or a missed deadline.
- **Consequences.** Let the player trace a letter, a map detail and the final town illustration back to the same Commission. Dreams are fictional experiences. The townspeople decide what to do with them.

**Requirement** means agreed release behavior. **Tuning** marks a playable numerical or authored default for validation. Use it as written until playtests justify changing it. **Proposal** marks a new implementation decision. The current Trick ID and Overview contract stay in place. New content IDs, schemas, contracts and migrations are proposals. The existing Trick remains read-only until built.

The [game design](dreamsmith.md) supplies the world and puzzle. The [illustrated Pana edition, scenes 01–38](dreamsmith-pana-design.docx) governs navigation and interaction. The [Manifest](../com.juanelojga.dreamsmith/manifest.json), [chat instructions](../com.juanelojga.dreamsmith/SKILL.md) and [Pana references](agents/platform.md) anchor integration. This document resolves differences for the demo. It uses Pana, blocks unstable standard weaves before spending, and ends on January 1. The illustrations are references, with all required behavior specified below.

**Success** means all seven dates are playable without chat, all six endings are attainable, and a returning player can finish an interrupted weave without paying twice. Target at least 80% tutorial completion and 70% unaided chapter completion. See [acceptance](#12-acceptance) for the test protocol.

## 2. Play loop

The **Workshop** is the room in Somnara. A **Commission** is one dated request. A **draft** is an editable sequence in the **Loom**. A **recipe** is a recorded sequence, reusable at full cost. A **dream** is a committed weave belonging to exactly one Commission. The **Vault** holds stock, the **Grimoire** records knowledge, and the **Book of Years** preserves completed winters.

| Phase | What the player can do | Exit |
| --- | --- | --- |
| Morning | Read replies, meet visitors, ask for clues, accept or decline, shop or barter, plan a draft. | Choose Begin afternoon. Available letters stay open. |
| Afternoon | Continue morning tasks, gather and weave. Gathering or weaving in the morning advances directly to afternoon. | Choose Begin night. Show unused AP and unfinished work. |
| Night | Deliver crafted dreams, inspect the ledger, finish the Tree on December 31. After the first delivery, crafting stays closed until dawn. | Return to afternoon freely before the first delivery that night. After delivery, finish any other deliveries, then end the day or seal the year. |
| January 1 | Watch the town change, read final replies, inspect the closing ledger and Book, replay. | Remain here or choose New game. No eighth date. |

**Tuning.** December 26–31 each open with 6 action points (AP). Gathering costs 2 AP, weaving costs 1 AP. All other demo activities cost 0 AP, including the communal dream. Unused AP expire. January 1 is the seventh date and a playable epilogue with 0 AP. Time only moves by player choice. Pausing, changing the device clock, closing Pana or reading chat cannot advance it.

**Commission lifecycle.** Available → accepted → crafted → delivered → resolved. Acceptance reserves one of three counter places until delivery. Choosing Later leaves the offer open. Decline closes an available letter for that date. A crafted dream cannot be dismantled or reassigned. Delivery pays once and queues a reply. The next dawn resolves the letter. After delivery, new acceptance waits until morning. Unaccepted offers expire at closing. Accepted and crafted letters carry over with a single late adjustment. Sealing closes remaining work as unfinished without a payout or extra loss of trust. Preserve its history.

**Always available.** Inspect owned stock, read earned clues, compare previews, open help, adjust accessibility and save. Leaving a station keeps the selected letter, draft, focus and scroll. Unconfirmed changes have Undo. Reversing an edit never undoes a paid transaction.

## 3. Campaign

### Calendar and authored encounters

**Tuning.** Use this fixed schedule. Commission IDs concatenate the day number and visitor code, for example `3ROW`. Each offer is due that night. A returning visitor with an outstanding letter waits until the next scheduled appearance. Suppress that day's duplicate offer at dawn. Trigger morning replies before creating offers. On day 1 wait for repair before creating the first offer. Dates are labels in Somnara, independent of the real year.

| Day | Visitors in reading order | What opens and what the player learns |
| --- | --- | --- |
| 1 · Dec 26 | ORI | Mend the Loom, open Orion's letter, follow five lit sockets, preview, weave, deliver, close the ledger. Show a first recipe and save. |
| 2 · Dec 27 | CLK, CAR | Orion's reply opens the window. Unlock all three routes, the stall and ordered reactions. Offer a free Moonlight → Ocean demonstration and its reversal. |
| 3 · Dec 28 | ROW, ELA, ORI | Meet the sailor and painter. Compare priorities. Introduce overhead and the first deadline comparison. |
| 4 · Dec 29 | MER, KEE, CLK | Open the Market of Memories as a stall tab. Trade a pearl for an echo. The Merchant accepts unstable dreams. Show Rowan's chart if earned. |
| 5 · Dec 30 | DRE, CAR, ELA | Reveal the Tree of Possibilities. Grant one each of SEC, SEE and PRO. Let the player draft three futures before committing stock. |
| 6 · Dec 31 | KEE, MER, DRE, ROW | Grant one MID. Four letters compete for three places. Offer the free Tree essentials, show a forecast and seal the year at night. |
| 7 · Jan 1 | Final replies | Reveal one town transformation, the year's totals and best dream. Archive one entry. Offer immediate replay. |

**First-day path.** A missed shuttle movement resets only the shuttle. Repair is free. Orion waits for acceptance and cannot be declined on day 1. Spotlight MEL, MOO, LAU, OCE, PEA in order. Let the player edit freely and restore the suggestion. Withhold the shop, map and other letters until day 2. Require repair, acceptance and a successful weave before entering night, then delivery before closing. Show the next required interaction in place of a disabled dead end. The suggestion always fits the untouched starter stock. Any legal weave earns Orion's reply. December 27 opens even with a weak result.

### Customers, targets and replies

**Tuning.** The vector key is **S** serenity, **W** wonder, **N** nostalgia, **A** adventure, **I** imagination, **M** mystery, **T** stability. All vectors in this document follow that order. Critical traits weigh 2. Other traits weigh 1. A dash means no forbidden motif. R = routine, P = personal, L = luxury, X = experimental. Keep targets fixed on repeat visits so players can improve a recipe.

| ID · visitor | Request | Tier | Target S/W/N/A/I/M/T | Critical | Required / forbidden | Town domain |
| --- | --- | --- | --- | --- | --- | --- |
| ORI · Orion | A peaceful voyage among stars | R | 90/60/50/25/30/10/90 | S,T | Stars / — | Harmony |
| CLK · Clockmaker | A day without clocks | R | 70/55/55/25/45/30/70 | S,N | Silence / Time | Harmony |
| CAR · Cartographer | Land beyond the map | P | 35/65/30/85/75/60/45 | A,I | Road / — | Discovery |
| ROW · Rowan | A familiar sea and a new island | P | 60/80/50/80/65/30/50 | N,A | Sea / — | Discovery |
| ELA · Elara | A color never painted | P | 30/90/25/45/95/55/40 | W,I | Bloom / — | Imagination |
| MER · Nameless Merchant | A face that cannot exist | X | 20/75/20/55/90/90/10 | I,M | Shadow / Sun | Mystery |
| KEE · Keeper of Years | A vanished winter market | L | 55/70/95/30/65/45/65 | N,W | Time / — | Prosperity |
| DRE · Dreamless One | A seed's first dream | P | 80/70/40/25/65/20/75 | S,I | Seed / Shadow | Abundance |

**Dialogue.** Selecting Ask reveals and saves the customer's clue for free. Accept directly also saves it. Later and decline remain separate choices. A repeat introduction recalls the last reply, then presents the same request as a second attempt. Before delivery, show the target, critical traits and motifs even if the player skipped dialogue. At dawn choose the following reply by final match. These are the authored lines and visible changes for the first playable version.

| Visitor | Clue | Strong, at least 85 | Fair, 50–84 | Weak, under 50 |
| --- | --- | --- | --- | --- |
| ORI | “Let the sky hold still.” | “I counted a new star.” Light the telescope. | “I slept through dawn.” Open the shutters. | “Even a flicker was enough.” Leave a candle. |
| CLK | “I miss quiet afternoons.” | “The square heard the snow.” Still the clock hands. | “I took a long lunch.” Add a bench. | “The ticking followed me.” Hang a muffler. |
| CAR | “Leave the last road unfinished.” | “I drew past the margin.” Extend the road. | “I found a footpath.” Add a sign. | “I'll try another bearing.” Turn the compass. |
| ROW | “I want to recognize the waves, but just once I'd like to be surprised by the shore.” | “There was land beyond the edge.” Add an island chart and red sail. | “I knew that harbor.” Light the pier. | “I lost the shore.” Leave a folded chart. |
| ELA | “Surprise me with something alive.” | “This color grows.” Paint a flowering mural. | “I kept a swatch.” Tint the gallery. | “I'll start with a sketch.” Hang an outline. |
| MER | “No daylight, please.” | “We met between reflections.” Add a masked silhouette. | “I almost knew them.” Fog a mirror. | “The face slipped away.” Leave an empty frame. |
| KEE | “Remember the last market bell.” | “The old stalls are singing.” Raise striped awnings. | “I recognized the tune.” Hang a bell. | “There was only an echo.” Leave a faded ribbon. |
| DRE | “Something small, somewhere safe.” | “I woke with a garden.” Open a greenhouse. | “A leaf unfolded.” Sprout a window box. | “I felt the soil.” Leave a planted pot. |

Each reply stays readable. Keep the strongest visual earned per visitor. A strong reply unlocks one optional conversation at the returning portrait, even on January 1. Show the original clue beside the response and let the visitor point out the change. A weaker reply offers Load recipe for a future visit. No branch removes a required unlock. For repeat deliveries in the same band, use the same reply and keep only one copy of that visual detail.

## 4. Loom

### Resolve a draft

**Tuning.** Compute in exact hundredths until the indicated rounding step. Round halves away from zero. Clamp means keep a value within its stated inclusive limits.

1. Place exactly one ingredient in each of **Foundation → Landscape → Emotion → Narrative → Awakening**. A repeated ID needs one unit per occurrence. A draft can contain empty slots and unavailable stock. Neither reserves resources.
2. Start at 0/0/0/0/0/0/20. Add each vector, multiplying only that ingredient's associated trait by 1.35. The respective traits are **N, A, S, I, T**. Negative values receive the same multiplier.
3. From day 2, inspect the four adjacent ordered pairs left to right. Apply each listed reaction once per matching position, including overlapping pairs. Add deltas after layer multipliers. Round each final trait once, then clamp to 0–100.
4. Form the set of motifs on occupied ingredients. For a complete order, sum each absolute difference from target times its weight, then divide by the sum of weights. Subtract that **unrounded** deviation from 100, subtract 15 if the required motif is absent and 20 if the forbidden motif is present. Apply each penalty at most once. Clamp to 0–100 and round once for the integer match.
5. A partial preview shows provisional traits, occupied motifs, shortages and remaining slots. Omit the match until complete. Include all active reactions in the numbers, showing a loose thread in place of each undiscovered name and delta. Preview never reveals a journal entry. The first committed occurrence reveals it permanently for that winter.
6. Confirm only with an accepted Commission, availability, 1 AP and stability ≥20. An X Commission waives only stability. A letter with a missing required motif can still be fulfilled at the reduced score. A rejected weave keeps the draft, stock and AP. Offer a stocked substitute ranked by legal stability first, then match, then ingredient ID ascending. Show the effect before changing anything.
7. Commit the five units and AP, record the dream, ordered recipe and discoveries, and change the letter to crafted in one transaction. Recipes have no extra modifiers in this demo. Loading one copies its IDs into a draft. For missing copies, leave a named empty socket and offer a source.

### Reference calculations

**Orion, December 26.** MEL → MOO → LAU → OCE → PEA produces 99/45/52/35/27/10/100. Stars is present. Weighted difference 68 over weight 9 gives 92%. The tutorial pays 99 G, grants 8 trust and leaves 219 G, 5 AP before closing, one dream and one recipe. The first morning after closing opens with 6 AP.

**Rowan, December 28.** Use a separate saved example with 120 G, the five units on hand and active reactions. Compare two free previews.

| Quantity | MOO → OCE → ORC → MEL → STA | OCE → MOO → ORC → MEL → STA |
| --- | --- | --- |
| Landscape adventure contribution | 35 × 1.35 = 47.25 | 0 |
| Reactions | Moonlit voyage, Celestial chorus | Distant tide, Celestial chorus |
| Final traits | 55/100/40/67/79/40/38 | 45/100/52/55/79/50/28 |
| Weighted difference | 5 + 20 + 20 + 26 + 14 + 10 + 12 = 107 | 15 + 20 + 4 + 50 + 14 + 20 + 22 = 145 |
| Sea present, total weight 9 | 100 − 107/9 → **88%** | 100 − 145/9 → **84%** |
| On-time payout and trust | 138 G, +8 | 134 G, +4 |

Commit the first, deliver at night and close. With no other transactions the balance is **120 + 138 − 5 = 253 G**. The next morning shows the island chart. Buying Stardust for 18 G in scene 11 is a separate example.

## 5. Catalog

### Ingredients

**Tuning.** IDs are stable. One quality, no decay. The first nine vectors and prices come from the game design. Remaining rows, all motifs and all domain assignments are proposed. Each ingredient has a single motif and a single town domain. **Common** identifies the six starter jars. All 20 regular items are renewable at the stall starting day 2. Event items have no sale price.

| ID | Regular ingredient | Family | S/W/N/A/I/M/T | G | Motif | Domain | Supply |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MOO | Moonlight Fragment | Celestial | 30/10/0/0/5/5/20 | 8 | Stars | Harmony | Common |
| MEL | Forgotten Melody | Memory | 5/10/35/0/10/5/5 | 12 | Song | Imagination | Common |
| ORC | Midnight Orchid | Botanical | 0/20/0/5/35/15/-15 | 15 | Bloom | Imagination | Forest |
| OCE | Ocean Whisper | Elemental | 10/15/5/35/5/0/5 | 10 | Sea | Discovery | Common |
| STA | Stardust | Celestial | 0/35/0/15/20/15/-5 | 18 | Stars | Discovery | Library |
| PEA | Silent Pearl | Void | 20/-5/-10/-5/-5/10/30 | 9 | Silence | Harmony | Common |
| DUS | Dust of Yesterday | Temporal | 5/0/40/0/15/15/-10 | 20 | Time | Prosperity | Library |
| LAU | Bottled Laughter | Emotion | 25/15/10/5/10/-10/10 | 7 | Joy | Prosperity | Common |
| IDE | Unborn Idea | Imagination | 0/20/0/10/40/15/-10 | 16 | Spark | Imagination | Library |
| BUD | Sleeping Bud | Botanical | 15/10/5/0/10/0/15 | 6 | Seed | Abundance | Common |
| INK | Unmapped Ink | Memory | 0/10/10/25/20/10/0 | 11 | Road | Discovery | Library |
| BEL | Glass Bell | Sound | 10/20/20/0/0/5/10 | 13 | Song | Prosperity | Stall |
| SHA | Mirror Shadow | Void | -5/10/5/10/25/35/-15 | 14 | Shadow | Mystery | Sea |
| SUN | Sunlit Thread | Celestial | 20/20/0/10/0/-10/10 | 9 | Sun | Abundance | Stall |
| MOS | Velvet Moss | Botanical | 25/0/15/0/5/5/15 | 8 | Bloom | Abundance | Forest |
| KEY | Key Without a Door | Object | 0/15/5/20/10/30/-5 | 17 | Road | Mystery | Stall |
| RAI | Rain on Glass | Elemental | 20/5/20/0/0/10/15 | 8 | Silence | Harmony | Sea |
| COI | Market Token | Object | 5/10/25/10/5/5/10 | 10 | Time | Prosperity | Stall |
| FOG | Folded Fog | Elemental | 10/5/0/10/15/30/-5 | 12 | Shadow | Mystery | Forest |
| KTE | Paper Kite | Object | 5/20/5/30/15/0/5 | 12 | Wind | Discovery | Sea |

| ID | Event ingredient | Family | S/W/N/A/I/M/T | Motif | Domain | Obtain |
| --- | --- | --- | --- | --- | --- | --- |
| SEC | Fragment of the Final Second | Temporal | 0/20/30/10/15/10/10 | Time | Prosperity | Day 5 letter |
| SEE | Seed of Tomorrow | Botanical | 15/20/5/10/30/0/10 | Seed | Abundance | Day 5 letter |
| MID | Bottled Midnight | Celestial | 5/40/0/15/20/20/5 | Stars | Discovery | Day 6 letter |
| PRO | Unwritten Promise | Imagination | 10/15/5/10/35/15/0 | Spark | Imagination | Day 5 letter |
| ECH | Echo of the Passing Year | Memory | 15/10/35/0/5/15/10 | Song | Harmony | Pearl barter |

Event ingredients work in either Loom or Tree. For this demo their effects are fully expressed by the table, ordered reactions and Tree affinities. No hidden inheritance or random modifiers. Show the source in an empty jar and a gift in the ledger when received.

### Exactly 25 notable discoveries

**Tuning.** The Grimoire counts unique IDs per winter. Count 12 ordered reactions, eight first customer replies, three first visits, the mended Loom and the sealed Tree. Recipes, repeat visits and reversed pairs with no listed reaction add no extra points. Keep the list of earned IDs in each Book entry. There is no completion gate.

| ID | Ordered pair | Revealed name | Trait changes |
| --- | --- | --- | --- |
| R01 | MOO → OCE | Moonlit voyage | S +10, T +10 |
| R02 | OCE → MOO | Distant tide | N +10, M +10 |
| R03 | MEL → STA | Celestial chorus | W +15 |
| R04 | ORC → PEA | Quiet imagination | T +15, M −10 |
| R05 | BUD → SUN | First green | I +10, S +10 |
| R06 | SHA → KEY | Door in the glass | M +20, T −5 |
| R07 | DUS → BEL | Last market bell | N +15, W +5 |
| R08 | RAI → MOS | Garden after rain | S +15 |
| R09 | INK → KTE | Map in the wind | A +15, I +5 |
| R10 | LAU → COI | A crowded square | W +10, N +10 |
| R11 | FOG → IDE | Unseen shape | I +15, M +5 |
| R12 | PEA → MEL | Lullaby | S +10, T +10 |

| IDs | Trigger | Record |
| --- | --- | --- |
| C01–C08 | First resolved delivery for ORI, CLK, CAR, ROW, ELA, MER, KEE, DRE respectively | Portrait, clue, reply and resulting town detail |
| V01–V03 | First paid visit to Forest, Sea, Library respectively | Illustrated origin and guaranteed yield |
| L01 | Repair | Shuttle stitch and five-layer lesson |
| Y01 | Seal | Chosen branch, forecast breakdown and destiny |

## 6. Economy

### Stock and exploration

**Tuning.** Start at 120 G, two each of MOO, MEL, OCE, PEA, LAU and BUD, zero otherwise. Buy 1–99 units of one regular ID per purchase. Show quantity, unit price, total and remaining gold. Allow no debt, partial purchase, selling or carrying limit. With exactly 0 G, claim one of each common item once per date from day 2 through day 6, even at night. At low positive gold, gathering with AP on a later day and the free Tree essentials still allow progress.

Gathering costs AP only. Each visit grants one guaranteed unit and one bonus unit. Show the guaranteed yield and the four possible bonuses before spending. Save the run seed and per-route visit counts. Use the run's positive integer ID as seed. Select the zero-based bonus index by `(seed + day + visits_already_paid_on_this_route_this_winter) mod 4`. Read, grant and increment together. Opening a route or reloading does not advance the count.

| Route ID | Destination | Guaranteed | Bonus cycle, starting at index 0 |
| --- | --- | --- | --- |
| forest | Whispering Forest | BUD | ORC, MOS, FOG, MOO |
| sea | Sleeping Sea | OCE | RAI, KTE, SHA, PEA |
| library | Library of Unwritten Books | MEL | INK, IDE, STA, DUS |

On day 3 of run 4, a first Sea visit grants OCE and PEA and takes 6 AP to 4. From day 4 until the final night, trade one PEA for one ECH once per winter, with no gold or AP cost. Leaving the stall has no effect.

### Settlement

**Tuning.** Base fees are R 70 G, P 100 G, L 150 G and X 100 G. Pay `round(base × (0.5 + match/100) × lateFactor)` once at delivery. Use 1 on time and 0.9 after the first missed deadline. Round only the final result. For Rowan at 88%, late delivery pays 124 G. Warn before closing with unfinished letters. Name each affected visitor, show both amounts for crafted work or both base fees for uncrafted work, and allow Return. Never compound the reduction.

Trust starts at 0 per visitor. Change by +8 at 85–100, +4 at 70–84, 0 at 50–69 and −3 at 0–49. Clamp to 0–100. Show the actual change after clamping. No trust loss from declining or missing a date alone.

Post a ledger line for every material, AP or gold transfer. Balance equals opening gold plus payouts minus purchases and overhead. Overhead is zero on days 1–2, then the lesser of 5 G and remaining gold at the close of days 3–6. Day 6 sealing includes that night's close exactly once. No charge on January 1. Record waived amounts, including the full 5 G on days 1 and 2. Show stock and barter separately from gold.

## 7. Town and finale

### From a Commission to a destiny

**Requirement.** The Tree opens on December 30. A shared root supports three branches in fixed order, **Growth**, **Discovery**, **Renewal**. Each needs two ingredient slots and a motif. Choose one completed branch to emphasize. Forecasts are free. Only a confirmed Seal the year on December 31 at night commits the seven units, resolves the ledger and creates January 1. Earlier visits to the Tree keep an editable draft.

**Tuning.** Use the following domain order for display and the last tie break. The Tree offers these six motif choices on every branch, including repeat choices. An ingredient contributes its catalog domain regardless of the branch motif. Domain **Discovery** and branch **Discovery** are separate selectors.

| Domain | Tree motif | January 1 scene and line | Lasting change in the saved town |
| --- | --- | --- | --- |
| Discovery | Sea | “The lighthouse points beyond the chart.” A boat leaves the pier. | Open a dotted sea route and inspect the island. |
| Abundance | Seed | “Winter grows a garden.” Vines climb the market roof. | Open the greenhouse and inspect a seedling. |
| Imagination | Spark | “The painted doors open.” A mural crosses the street. | Turn a painted door to reveal a second street. |
| Prosperity | Time | “The square remembers its song.” Brass bells wake the stalls. | Select a striped stall to hear the captioned bell. |
| Harmony | Silence | “The whole town takes a breath.” Neighbors share a lantern walk. | Light the public garden lanterns. |
| Mystery | Shadow | “One more window than yesterday.” A staircase appears in the mirror. | Trace the hidden landing in the glass. |

### Forecast calculation

**Tuning.** Show three contributions per domain. Keep fractions exact through comparison. Round display values to two decimals and show an explicit tie explanation when needed.

1. **Earlier work.** Each delivered Commission adds its integer match to its visitor's domain. Find the most frequent ingredient domain in its dream, breaking a count tie by first slot. If different, add half the match there. Keep raw totals. For scoring, prior influence per domain is the lesser of 100 and that total. The ledger identifies the source dream for each addition.
2. **Branch fit.** Give Growth an imagination target of 60, Discovery an adventure target of 60 and Renewal a serenity target of 60. Sum the root and the branch's two raw vectors, without Loom multipliers, reactions or starting stability. Fit is the associated trait divided by 60, clamped to 0–1. Show as a percentage. A zero fit is valid.
3. **Final dream.** For each branch and each domain, give 20 points if the root belongs to it, 20 per matching branch ingredient and **20 + 20 × fit** if its motif was chosen. All other contributions are zero. Average that domain's three branch totals to obtain affinity in 0–100. Count the root in all three calculations but consume it once.
4. **Emphasis.** Alignment is 100 for the domain of the emphasized branch's motif and 0 elsewhere. Final score = **0.60 × affinity + 0.25 × prior influence + 0.15 × alignment**. Highest wins. Among exact leaders prefer the emphasized motif's domain if present, then the first in the table above. Recompute on Seal. A changed forecast needs a fresh review.
5. **Epilogue.** Apply only the winner's transformation and retain customer details as overlays. For example, Rowan's red sail can appear in a Harmony garden pond. No ending has a higher reward or blocks replay.

### A guaranteed finish

On day 6 the town provides a free Tree-only reserve of one each of MOO, BUD, IDE, OCE, KTE, PEA and LAU. Display it separately from the Vault. Use the reserve first for each matching ID, then owned stock including event items. Reserve items cannot be sold, bartered or used at the Loom. **Use town supplies** loads MOO as root, BUD + IDE with Seed, OCE + KTE with Sea, PEA + LAU with Silence and emphasizes Discovery. It costs 0 AP and 0 G and is valid even if the player used MID elsewhere. Before sealing, list exactly which Vault units will be spent, any unfinished letters and the predicted winner. Cancel returns to editing.

**Worked forecast.** The free arrangement has Growth fit 55/60, Discovery fit 1 and Renewal fit 1. Harmony has 20 root points on all three branches, 20 from PEA and 40 from Silence, so its affinity is 40. Discovery has 40 from the pair and 40 from Sea, so its affinity is 80/3. With prior influence zero these domains score 24 and 31 respectively. The tutorial's suggested 92% Orion result adds 23 to Harmony, changing the winner to Harmony. Switching all motifs to Sea and emphasizing Discovery lets the player change that outcome.

**Six reachability fixtures.** After the suggested tutorial, skip optional orders, reach day 6 with at least 84 G and shop before night. For each row use seven copies of the listed regular item, including the root, the indicated motif on all branches and any emphasis. Buy missing units before night. Each target receives at least 80 affinity and 100 alignment. Its score is at least 63, while every competitor has at most 25. These are independent runs. Repeated ingredients make the endings easy to target. During playtests, check whether that tactic crowds out mixed recipes.

| Ending | Item × 7 | Motif | Maximum purchase cost |
| --- | --- | --- | --- |
| Discovery | OCE | Sea | 70 G |
| Abundance | BUD | Seed | 42 G |
| Imagination | MEL | Spark | 84 G |
| Prosperity | LAU | Time | 49 G |
| Harmony | MOO | Silence | 56 G |
| Mystery | FOG | Shadow | 84 G |

**Book of Years.** Archive the final illustration key, all replies and story details, each discovered recipe and discovery ID, closing balance, ledger, forecast and emphasis. Best dream is the highest delivered match, then highest payout, then earliest dream ID. Save one entry per completed winter. Reopening a scene or retrying Seal cannot append another. A new game starts fresh while preserving prior entries and accessibility choices.

## 8. Scenes

### Art direction and shared behavior

The Workshop is the navigation. Frame an indigo sky with brass, parchment, lavender shadow and warm amber light. Give each destination a persistent silhouette. The cat, a loose thread, an unfinished chart and a red sail connect the opening to the ending. Layer painted motifs for a preview. Use subtle motion, glass chimes and mechanical clicks sparingly. Caption meaningful sound and show a still alternative to motion. No flashing. Paintings convey atmosphere, and selectable objects have real controls, visible names on focus and equivalent text.

Use Pana tokens for layout and control styling in both themes. Preserve component markup, roles, ARIA and data attributes. Use Huge Icons for interface glyphs. The host owns its header, Back and chat composer. Save selection, filters, scroll and focus in navigation history for distinct scenes. Restore on Back. Menus and dialogs close in place. Escape closes the top overlay before opening Pause. Include station shortcuts so play never depends on host Back.

**Shared states.** On first load use `skeleton` with a spoken status. Empty collections use `emptystate` with the next action and an example request to Pana. Show persistent errors in `banner` with Try again. During refresh retain the last confirmed view. Disable only conflicting controls while saving, announce success with a status or `toast` and restore focus after dismissal. Every ready scene below has a named destination. In the opening state link to “Start a new winter.” In the empty Grimoire offer “Show me how to weave my first dream.” Center short forms in `dialog` on wide screens and `bottomsheet` on narrow screens. Use `alertdialog` for consequential confirmation.

### Scene index and interaction contract

Numbers match the illustrated edition. Handler names below refer to [section 9](#9-pana-contracts). Local navigation and filtering use existing replies. A scene may be a state of a shared view.

| # · Scene | What the player sees and can do | Data and Pana components |
| --- | --- | --- |
| 01 · Main menu | Highlight New game on first visit, Continue on return. Open collected endings. Continue restores the saved room or epilogue. | `workshop`, `book`, `new_game` · button, list |
| 02 · First morning | Drag the shuttle through the ring or select shuttle then ring. A miss restores it. A gold stitch, click and cat's ears reveal the letter. | `repair_loom` · button, drag |
| 03 · First recipe | Open Orion's letter, accept, then light each socket in turn. Three loose illustrations explain memory, sky and waking. Restore suggestion at any time before weaving. | `commission`, `decide`, `preview` · card, progressbar |
| 04 · Workshop | Six lights, date, phase, gold and stamped letters surround clickable objects. Envelope opens 06, Loom 17, cabinet 10, book 12, window 08, lantern 23. | `workshop`, `phase` · button, badge |
| 05 · Station menu | Crescent lists every station, Tree and Pause. Locked Tree names December 30. Returning restores the unfinished selection. | `workshop`, `save_draft` · list, bottomsheet |
| 06 · Correspondence | Select a seal for fee, deadline and motif. Meet opens 07. Later preserves it. At capacity keep the fourth readable. Resolved seals open replies. | `workshop`, `commission` · list, badge |
| 07 · Customer dialogue | Ask for the highlighted clue, accept or decline. Show Rowan's compass alongside his 100 G request. Strong replies show a town detail. | `ask_clue`, `decide` · card, button |
| 08 · Town map | Three named nodes show guaranteed finds and AP. With fewer than 2 AP allow inspection and link to the stall. | `supplies`, `gather` · card, button |
| 09 · Gathering | Animate or list both finds and AP remaining. Open Vault focuses the guaranteed item. Map keeps the selected route. | `gather` receipt · toast, list |
| 10 · Dream Vault | Select a jar for count, motif, traits and origin. Empty silhouettes retain sources. Take to Loom selects it in 16. | `supplies` · list, card |
| 11 · Stall | Change quantity, show both balances, buy or leave. One STA takes 120 G to 102 G. Offer gathering, a free bundle when eligible and barter from day 4. | `supplies`, `buy`, `claim_bundle` · numberinput, button |
| 12 · Grimoire | Pick, pin or load an ordered recipe beside the current customer's match. Empty book links to 17. | `journal`, `pin_recipe`, `preview` · list, togglebutton |
| 13 · Search | Search Sea across known ingredients, recipes, reactions and clues. Clear preserves the visitor. Best match sorts by match then earliest dream ID. | `journal`, `preview` · textinput, emptystate |
| 14 · Reaction journal | Compare ordered pairs. Choose two neighboring sockets and highlight replacements. Undo restores both. Unknown entries keep a loose thread. | `journal`, `preview` · card, button |
| 15 · Missing stock | Name each shortfall. Keep four placed ingredients for a missing fifth. Link to its stall offer, a route or substitutes. Returning preserves the other slots. | `supplies`, `preview` · banner, list |
| 16 · Ingredient picker | Show the selected layer, base and adjusted trait. Drag or select then place. Cancel leaves the draft intact. | `supplies`, `preview` · list, drag, button |
| 17 · Dream Loom | Five sockets, ordered threads, Undo, Match and Preview. Swapping two sockets updates the same draft and free comparison. | `preview`, `save_draft` · button, progressbar |
| 18 · Trait comparison | Seven rows show ideal, actual, weight, motif penalties and contributing pieces. Return without losing the draft. | `preview` · table, collapsible |
| 19 · Low stability | Announce the number and blocking rule. Try Pearl compares a replacement before accepting. Experimental letters retain a warning and allow weaving. | `preview` · banner, button |
| 20 · Dream preview | Show waves, stars and compass for Rowan's example. Offer a still painting and text description. Adjust returns to 17. Weave for 1 AP opens 21. | `preview` · card, button |
| 21 · Craft confirmation | Review five medallions, quantities and AP before and after. Adjust costs nothing. Weave now commits once and places a finished dream on the letter. | `weave` · dialog, bottomsheet |
| 22 · Night delivery | Match letter and painting, show actual fee and trust change, then Deliver or Hold. Route the reply to the next dawn. | `commission`, `deliver` · card, button |
| 23 · Night ledger | Itemize opening gold, changes, overhead and closing balance. Show the next date. End day opens 24 when needed, or 28 on day 6. | `ledger`, `phase`, `end_day` · table, button |
| 24 · Deadline warning | Name affected letters and fee changes. Return to order or proceed once. Distinguish last-night forfeiture from a late fee. | `ledger`, `end_day` or `seal_year` · alertdialog |
| 25 · Barter | Review one pearl for one echo. Keep pearl cancels. With two pearls, trading leaves one pearl and changes no gold. | `supplies`, `barter` · card, button |
| 26 · Shared dream | Place one root, two items and one motif per branch. Replacing the root updates all fits. Show town supplies on day 6. | `forecast`, `save_draft` · selector, card |
| 27 · New Year's Eve | Choose leaves, ship or blossoms for emphasis. A labeled line connects the crown to the root. See the future opens 28. | `forecast` · radiolist, button |
| 28 · Destiny forecast | Show six scores, the 60/25/15 split, winning reason, costs and unfinished work. Change branch or confirm Seal the year. | `forecast`, `seal_year` · table, alertdialog |
| 29 · New Year's Day | Reveal the winning town, play its small interaction, highlight earned details and link to the Book. | `book` · button, card |
| 30 · Book of Years | Select a winter. Pair the town and final letter with best dream, discoveries and balance. Play again opens 01. | `book` · list, card |
| 31 · Pause | Show last saved date and phase, Resume, Guide, Settings, Save & return to title. Leave only after save succeeds. | `save_draft` · dialog, list |
| 32 · Field guide | Show the day's sequence and a worked pair. Open the relevant station or return with focus intact. Hide future story outcomes. | `workshop`, `journal` · collapsible, button |
| 33 · Settings | Music and effects volume, captioned sample, text scale, persistent labels and reduced motion. Done remembers choices across winters. | `workshop`, `preferences` · slider, switch |
| 34 · Controls | Capture a replacement key. Name conflicts without changing either action. Restore defaults. Announce ingredient names and quantities. | `preferences` · list, banner |
| 35 · New game confirmation | Show the active date and what survives. Focus Keep playing. Escape cancels. Start over replaces the active save once. | `new_game` · alertdialog |
| 36 · Opening | Show a lantern and status, then route to 01. A read error preserves the previous save and offers Retry. | `workshop` · skeleton, banner |
| 37 · Save recovery | Keep five selections visible, freeze spending and check the receipt. Restore the committed dream or retry the original unchanged request once. | `receipt`, `workshop` · banner, button |
| 38 · Pana layouts | At 375 px stack five sockets, show one book page and named station choices. Keep primary action above the composer. At desktop width use facing pages and a side-by-side Loom. | All views · button, list, bottomsheet |

Use the same content order at 200% text scale. Tab follows the visible sequence. Enter or Space selects. Drag always has a click, tap and keyboard alternative. Preserve focus when background refresh changes no data. Never identify a trait, blocked action or ending by color alone.

## 9. Pana contracts

### Shared rules

**Proposal.** Keep the Trick ID and name. Its future one-line description is “Run a dream Workshop in Somnara, weave Commissions and choose the town's New Year.” Every Handler below is shared by the GUI and Pana chat. Use the exact names in the Manifest, typed API, Mock SDK and Trick SKILL.md. The GUI column gives representative scene numbers. Scene 01 shows the lifetime count as a quiet caption once a dream exists. No Handler requires chat.

- All successful replies are **objects** with `ok` true plus the fields shown. All except the existing `overview` include the integer `revision` of the returned state. Every failed business rule returns `ok` false and `error` containing the exact text in the error catalog. Never change state on failure.
- In the tables **s** means string, **i** integer and **b** boolean. All inputs are required. All Query parameters are declared **string**, including numeric IDs and days. Convert numeric Query values with `trick.param(key, int)`. Read Event fields with `trick.payload` and the declared type. IDs are case sensitive. Display translated names to players.
- **Slots** is a single string of five comma-separated ingredient IDs in Loom order. Use `-` for each unfilled slot. **Tree** is a string of eleven comma-separated tokens in this order — root, Growth item 1, item 2, motif, Discovery item 1, item 2, motif, Renewal item 1, item 2, motif, emphasized branch. Use catalog IDs, exact Tree motif and branch names, and `-` for blanks. No spaces around commas. Valid partial strings support editing. Empty string in a saved draft means the entire section is untouched.
- IDs for a run, recipe and dream are positive integers. Commission, visitor, item, route and discovery IDs are strings from the tables. References must belong to the current winter except when reading the Book. Return zero counts for absent stock and null for absent objects or uncomputed scores. Currency and AP are integers. Vectors and domain scores follow the published column orders.
- A **letter** includes ID, visitor, request, tier, fee, due day, status, late flag, clue if known, trust, dream ID, payout and earned reply if any. Serialize status as available, accepted, crafted, delivered, resolved, declined, expired or unfinished. **Stock** lists item ID and quantity. **Changes** lists signed gold, AP and stock differences, newly earned discovery IDs and actual trust change. **Draft** includes the durable scene, selection, Commission ID, Slots and Tree. A **dream** includes ID, order, recipe ID, ordered slots, day, traits and match. A **reaction** has the left socket number (1–4), ID, name and delta, with only the number present before discovery. **Settings** uses the Event fields below. A **summary** contains run ID, status, day, phase, gold, AP and repair flag.

### Queries

Queries are read-only. Show only current or earned information. The listed errors apply in addition to shared field validation. Q03–Q08 require a current winter (E00 if absent). A completed winter remains current through the January 1 epilogue. Before any winter, Q02, Q09 and Q10 work alongside Q01. Q07 is available from day 5.

| ID · Query and string parameters | Reply beyond envelope and usage | GUI | Example request to Pana | Errors |
| --- | --- | --- | --- | --- |
| Q01 · `overview()` | `count` of all rows in dreams, including previous winters. Preserve the existing cheap smoke test. | 01 | “How many dreams have I woven?” | — |
| Q02 · `workshop()` | `summary, letters[], draft, settings, unlocks[], influence[], bookCount, nextStep`. Before first play return null summary and draft, defaults and empty lists. | 01–06, 31–38 | “Where did I leave off?” | — |
| Q03 · `commission(order)` | `letter, target, weights, required, forbidden, canAsk, canAccept, dream, projectedPayout, trustDelta`. A crafted dream includes slots, traits and match. | 03, 06–07, 22 | “What does Rowan need?” | E04 |
| Q04 · `supplies()` | `items[], stock[], routes[], bundleAvailable, barterAvailable, reserve[]`. Item records include catalog data, availability and sources. Route records include guarantee, possible bonuses and AP cost. | 08–11, 15–16, 25–26 | “Where can I find a pearl?” | — |
| Q05 · `preview(order, slots)` | `traits, contributions[], motifs[], reactions[], missing[], empty[], match, penalties, stable, canWeave, reason, alternatives[], payout`. Include known pair positions, masked unknowns and the best stocked substitution per socket. Each contribution names the slot, base vector and layer bonus. No purchase required. | 03, 12–21 | “What if I reverse the moon and the shell for Rowan?” | E04, E08 |
| Q06 · `journal(term)` | `recipes[], discoveries[], clues[], hints[], totalEarned`. Empty term returns all known entries. Case-insensitive substring match on names, motifs, clues and known reactions. Pins first, then newest first. | 12–14, 32 | “Show me my recipes with Sea.” | — |
| Q07 · `forecast(tree)` | `fits[], affinity[], prior[], alignment[], scores[], leader, tieBreak, missing[], reserveUsed[], vaultUsed[], canSeal, reason`. Until complete, show only computable fits and shortages, with no leader. | 26–28 | “What would emphasizing Renewal change?” | E09, E10 |
| Q08 · `ledger(day)` | `opening, lines[], revenue, purchases, overhead, waived, closing, outstanding[], warnings[], closed`. Day 7 is a read-only six-day aggregate. Open days show projected close. | 22–24, 28–30 | “What happens if I close tonight?” | E20 |
| Q09 · `book(run)` | `entries[], entry`. Pass “0” to list completed winters newest first. A positive archived ID returns its complete entry and an empty list. | 01, 29–30 | “Show me the winter when the harbor changed.” | E21 |
| Q10 · `receipt(request_id)` | `found, event, result`. A found result is the original successful Event reply including its original revision. Unknown ID returns false and null details. | 37 | “Did that weave go through?” | E01 |

An empty, partial, short-stock or unstable preview is a valid response. Return the first applicable commit error as `reason`, or null when permitted. A practice draft uses E04 until the player selects a Commission. When no Commission is selected, allow an empty order in Q05 to inspect a free practice draft. Return traits and reactions with a null match and payout. A free preview may compare a known letter after resolution, with committing disabled. Q06's total counts all earned discoveries before filtering. A recipe includes ID, ordered IDs, pin status and recorded dream IDs.

### Events

**Common fields on every row** are `request_id:s` (nonempty, unique per intent) and `revision:i` (last observed global revision, starting at 0). Each success returns `request_id, revision, summary, changes` plus the row's result. Empty changes use zeros and empty lists. Every Event can fail with E01–E03. Require an active winter (E00) except for new game, preferences, and saving a current epilogue view. Apply E05 for a wrong phase and E09 for a locked date or unrepaired station where indicated by sections 2–3. Specific errors below cover additional rules.

| ID · Event and additional fields | Transition and result fields | GUI | Example request to Pana | Errors |
| --- | --- | --- | --- | --- |
| A01 · `new_game(replace:b)` | Start day 1. Require true only to replace an unfinished run after explicit confirmation. Archive entries and settings survive. Return `run, draft`. | 01, 35 | “Start a new winter.” | E22 |
| A02 · `repair_loom()` | Day 1, once. Set repaired, grant L01 and reveal Orion. Return `letter`. | 02 | “Mend the Loom.” | E06 |
| A03 · `ask_clue(order:s)` | Reveal an available or accepted letter's clue. Reading a known clue is free. Return `letter`. | 07 | “Ask Rowan what he remembers.” | E04, E06 |
| A04 · `decide(order:s, choice:s)` | Accept or decline an available letter. Values `accept`, `decline`. On acceptance save clue and reserve a place. Return `letter, placesLeft`. | 03, 07 | “Accept Elara's letter.” | E04, E06, E07, E11, E23 |
| A05 · `phase(to:s)` | Move to `afternoon` or `night` using the legal transitions in section 2. Return `outstanding[]`. | 04, 23 | “Begin the night.” | E05, E11 |
| A06 · `gather(route:s)` | From day 2 spend 2 AP, enter afternoon, record visit, grant two finds. Return `route, guaranteed, bonus, visits`. | 08–09 | “Spend 2 AP at the Sleeping Sea.” | E12, E13 |
| A07 · `buy(item:s, quantity:i)` | From day 2 debit the full regular-item price and credit stock. Return `item, quantity, cost, owned`. | 11 | “Buy one Stardust for 18 gold.” | E14, E15, E16 |
| A08 · `claim_bundle()` | From day 2 with zero gold and no claim today, grant one of each common. Return `stock`. | 11 | “Collect today's free bundle.” | E17 |
| A09 · `barter()` | From day 4 exchange one PEA for ECH once. Return `stock`. | 25 | “Trade my pearl for an echo.” | E18, E19 |
| A10 · `pin_recipe(recipe:i, pinned:b)` | Set the favorite flag on a known recipe. Return `recipe, pinned`. | 12 | “Pin the voyage I just wove.” | E24 |
| A11 · `save_draft(scene:s, selection:s, order:s, slots:s, tree:s)` | Persist an editable checkpoint without reserving stock. Empty order saves a practice draft. Save an empty Tree before day 5. Preserve both stations. Return `draft`. | 05, 17, 26, 31 | “Save my unfinished weave.” | E04, E08, E09, E10, E25 |
| A12 · `weave(order:s, slots:s)` | Recompute the accepted order, consume once, enter afternoon, clear its active draft and record the result. Return `dream, recipe, letter, reactions[]`. | 21 | “Weave these five for Rowan for 1 AP.” | E04, E06, E08, E26, E19, E13, E27 |
| A13 · `deliver(order:s)` | At night deliver the corresponding crafted dream. Credit payout, apply trust and influence, queue reply. Return `letter, payout, influenceDelta[]`. | 22 | “Deliver Rowan's dream.” | E04, E06 |
| A14 · `end_day(accept_late:b)` | At night on days 1–5, settle overhead, carry late work, open dawn and grant unlocks once. True acknowledges shown affected letters. Return `closedDay, balance, replies[], letters[]`. | 23–24 | “Close tonight and carry Elara's letter at the lower fee.” | E11, E28, E29 |
| A15 · `seal_year(tree:s, winner:s, confirm:b)` | Day 6 night. Require true and the reviewed winning domain. Charge seven units across reserve and Vault, close, grant Y01, resolve replies and archive. Return `run, winner, entry`. | 24, 28 | “Seal the year with Discovery as forecast.” | E10, E30, E19, E31, E32 |
| A16 · `preferences(music:i, effects:i, scale:i, labels:b, reduced:b, keys:s)` | Save a complete settings snapshot, including unchanged values. Return `settings`. | 33–34 | “Turn motion down and keep labels visible.” | E33, E34 |

**Checkpoint rules.** Save the underlying stable scene ID from 02–30, with overlays 15, 16, 19, 21, 24 and 28 mapped back to their parent before saving. Store the selection as an empty string or a known item, route, visitor, Commission, branch or recipe ID. Keep transient scroll and focus in the GUI history. Resume at 04 when a selected object is no longer available, or 02 before repair and 29 after completion. Reject inaccessible destinations. A successful close clears drafts for closed or expired letters, keeps carried work and opens the next morning. Coalesce edits before issuing a checkpoint. Serialize local saves with other Events.

**Settings defaults.** Music 60, effects 70 (0–100 inclusive), scale 100 (100, 125, 150 or 200 percent), labels visible, reduced motion follows the system on first open. Use still transitions whenever either system or player requests them. Keys string contains four distinct uppercase A–Z letters in Workshop, Loom, Grimoire, Vault order, default `WLGV`. Ignore shortcuts in text controls, overlays and modified keystrokes. Never remap Tab, Escape, Enter or Space.

### Exact business errors

Use `Fail` with the following messages. Codes are cross-references in this document. Do not expose them as extra wire fields. Check receipt identity first, revision next, then current winter, tutorial and date, phase, references, and row-specific rules in listed order. Before repair allow the menu, help, settings, save, replacement and repair. Other gameplay Events return E09. On January 1 allow preferences, a checkpoint, New game and read-only inspection. Use the same message in the Mock SDK, chat and GUI. For inherited field errors retain the shared helper's wording, including “Missing {key}.”, “{key} is not valid JSON.” and “{key} must be {type}.” with the helper's text, a whole number or true or false. Unexpected errors use “Something went wrong. Try again.”

| ID | Condition | Exact message |
| --- | --- | --- |
| E00 | Missing or inactive winter | Start or continue a winter first. |
| E01 | Blank request ID | A request ID is required. |
| E02 | Same ID, different request | This request was already used for a different action. |
| E03 | Stale revision | The Workshop changed. Review it and try again. |
| E04 | Unknown letter | That Commission is unavailable. |
| E05 | Wrong phase or transition | You cannot do that in this part of the day. |
| E06 | Repair already done or incompatible letter status | That step is already complete or unavailable. |
| E07 | Fourth acceptance | All three places are taken. |
| E08 | Wrong Slots length or unknown ingredient | Choose five valid slots, using a blank for an empty one. |
| E09 | Locked content | That part of the Workshop is still locked. |
| E10 | Invalid Tree token or layout | Check the root, branches, motifs and emphasis. |
| E11 | Declining tutorial or leaving a required step | Finish Orion's lesson first. |
| E12 | Unknown route | Choose a route on the town map. |
| E13 | Insufficient AP | You do not have enough action points. |
| E14 | Unknown item or unavailable for sale | The stall does not sell that ingredient. |
| E15 | Quantity outside 1–99 | Choose a quantity from 1 to 99. |
| E16 | Insufficient gold | You do not have enough gold. |
| E17 | Ineligible recovery claim | The free bundle is available once a day at zero gold. |
| E18 | Barter used | You have already made this trade. |
| E19 | Missing stock, including duplicates | You do not have enough of those ingredients. |
| E20 | Day outside 1 through current day | Choose a day you have reached. |
| E21 | Unknown completed winter | That winter is not in the Book of Years. |
| E22 | Replacement unconfirmed | Confirm before replacing your current winter. |
| E23 | Unknown decision | Choose accept or decline. |
| E24 | Unknown recipe | That recipe is not in your Grimoire. |
| E25 | Invalid checkpoint | Choose an available scene and selection. |
| E26 | Incomplete weave | Fill all five sockets before weaving. |
| E27 | Standard stability under 20 | This dream needs at least 20 stability. |
| E28 | Day 6 ordinary close | Seal the year at the Tree of Possibilities. |
| E29 | Unacknowledged new late letters | Review the late fees before ending the day. |
| E30 | Incomplete Tree or no emphasis | Complete all three branches and choose an emphasis. |
| E31 | Winner mismatch | The forecast changed. Review the new destiny. |
| E32 | Seal unconfirmed | Confirm the town's destiny before sealing the year. |
| E33 | Invalid volume, scale or key format | Check the volume, text size and shortcut keys. |
| E34 | Shortcut conflict | Two actions cannot use the same key. |

### How chat plays beside the GUI

- Resolve names against the current Workshop. Ask which letter or recipe when ambiguous. Answer questions with Queries. “What if…?” always previews. Give hints from unlocked clues, stock and known reactions. Never reveal later dialogue or invent an outcome.
- Pair the visible action label or chat offer with its exact quantity, cost and consequence. “Buy one Stardust for 18 G” authorizes that purchase. “Buy some” needs a quantity and a quoted price. After a clear offer, “yes” applies once to that offer. Cancel, a different intent or a changed revision clears it.
- A deliberate Accept, Decline, Deliver, Trade or priced action is sufficient when its effect is shown. Keep the illustrated final weave review, late-letter warning, replacement warning and final forecast. In chat, present the same review once, then accept an explicit confirmation for that exact decision. Never infer permission to replace a winter or seal a different forecast.
- Read the current revision before proposing an action. On success report the result and remaining resources. On a changed state, present the refreshed comparison before committing. For a lost response use Q10. The game remains fully playable with chat closed.

## 10. Architecture and saves

### Ownership

**Proposal.** The Svelte and TypeScript GUI renders the scenes. The typed API is the only GUI layer that names Handlers. A shared reactive store owns the last confirmed revision and local edits. Python 3.12 standard-library Handlers own puzzle arithmetic, eligibility, scheduling, money and persistence. SQLite holds the authoritative state. Neither chat nor the GUI accepts client-computed payouts or inventory. The Mock SDK mirrors replies and errors in development. Match it to fixed examples rather than maintaining separate balance rules.

Package versioned, read-only JSON content for the ingredients, reaction pairs, visitors, schedule, authored replies, domains, scene text and illustration keys. Keep stable IDs independent of display strings. Validate unique IDs, counts, seven signed values, valid references, allowed tiers, motif sources, positive costs, two critical traits per visitor, reachable dates and distinct ordered pairs on load and in CI. Preserve older content versions for active winters. Render player data as text, never as raw HTML. Completed entries contain their own text and outcome snapshots. No network, generated dialogue or external clock is needed for the game rules.

### Proposed SQLite schema

Use one database in the Trick's app support directory. **I** = INTEGER, **T** = TEXT, **J** = TEXT containing validated JSON, **?** permits null. Flags are 0 or 1. The key column names the primary key. Fields named in the key also appear in the columns list. IDs marked run reference `winters.id`. Composite references stay in the same winter. Catalog IDs reference the winter's immutable content version.

| Table | Key | Columns and constraints |
| --- | --- | --- |
| profile | id | id I fixed at 1, current_run I? → winters, revision I ≥0, settings J |
| winters | id | id I, content_version T, seed I, status T (active, complete, replaced), day I 1–7, phase T (morning, afternoon, night, epilogue), gold I ≥0, ap I 0–6, repaired I, influence J |
| stock | run, item | run I, item T, quantity I ≥0. Missing row means zero. |
| visits | run, route | run I, route T, count I ≥0 |
| visitors | run, visitor | run I, visitor T, trust I 0–100, clue_known I, best_scene T?, last_reply T? |
| commissions | run, id | run I, id T, visitor T → visitors, due_day I, status T, late I, delivered_day I?, payout I?, reply T? |
| recipes | id | id I, run I, slots T, pinned I. Unique run and ordered slots. |
| dreams | id | Existing id I, add run I?, commission T?, recipe I? → recipes, traits J?, match I?, day I?. Unique run and commission. Require all new fields on new rows. |
| discoveries | run, id | run I, id T, day I, source T. One record per earned ID. |
| ledger_lines | id | id I, run I, day I, kind T, source T, gold_delta I, ap_delta I, stock_delta J, detail J. Order by id. |
| days | run, day | run I, day I, opening I, closed I, closing I?, overhead I?, waived I?, bundle_claimed I |
| drafts | run | run I, scene T, selection T, commission T?, slots T, tree T |
| years | run | run I, destiny T, emphasis T, snapshot J, format_version I |
| receipts | request_id | request_id T, event T, input J, result J, revision I. Unique revision per successful Event. |

Keep one active winter via a unique partial index on active status. Use the profile pointer for Continue. Commission IDs in dreams and drafts reference the corresponding Commission. Enforce one barter per run with a unique ledger index for that kind. Index ledger by run/day, Commissions by run/status, dreams by run and recipes by run. Represent one-time gifts and the initial stock as ledger entries. Day 1 opening is 120 G. Each new dated row opens with the previous closing balance. A zero-gold bundle claim and its stock credit share one transaction. Derive the Tree reserve from date and seal status.

**Append-only migration.** Keep the shipped creation of `dreams(id)` as version 1. Append version 2 for new tables, nullable dream references, indexes and a default profile at revision 0 with no winter. Existing dream IDs remain valid and count toward Q01 without inventing history. A migrated database never implies an active save. Use the shared migration runner and foreign keys. Repeat installation must not reset the profile. For later changes append migrations and retain readers for older Book snapshots. On incompatible content or a failed read preserve the database, show Retry and do not silently start over.

### Save and recovery protocol

1. Create a fresh request ID per committed intent. Keep the unchanged payload and ID while awaiting its result. Disable repeats immediately. In the existing database transaction, look up that ID **before** checking revision. For an identical Event and normalized typed input return the original reply exactly. Different input yields E02. Do not reuse a failed intent for a changed decision.
2. Compare profile revision to the submitted revision. Recompute eligibility, costs and outcome within the same transaction. Write all affected rows, increment revision once, insert the successful reply into receipts and commit. On any failure roll back the entire operation. Use SQL placeholders, the unmodified shared Python helper and a single JSON reply on stdout.
3. Persist immediately after every committed Event, including day boundaries. Checkpoint edited drafts after 500 ms idle, on station departure and before returning to title. Do not save on passive refresh. On interruption restore the last acknowledged checkpoint. Retain dirty edits in the open view while a save fails. Save & return cannot leave on failure.
4. After an ambiguous response freeze further spending and ask for the original receipt. If found, display that result and refresh current state. If absent and the revision is unchanged, retry **once** with the identical ID and payload. Otherwise refresh and require review. If still uncertain, retain the draft and offer another receipt check. A fresh launch reads durable state and never blindly resubmits an action.
5. Refresh after an Event, on matching `mano-trick-data-changed`, on becoming visible and every 10 seconds while visible. Stop polling while hidden. Ignore older replies. For unchanged revisions preserve focus and scroll. Do not overwrite a local draft on a conflicting chat edit. Offer Load saved or Review my draft against the new stock. A draft from a replaced winter cannot be restored into another.
6. A replacement retires the previous run, clears its playable checkpoint and switches the pointer atomically. Retain its dream rows for the lifetime count and any previously completed entries. A seal settles all pending deliveries and records the year in the same commit. Replaying creates a new run ID and seed. A save reload restores the original seed and visit counters.

## 11. Player stories

Each story has a visible outcome. Parentheses identify scene or Handler coverage. Each numbered item is independently testable through the public interfaces in [section 12](#12-acceptance).

1. As a Pana user, when I open Dreamsmith, I want a spoken loading status and then New game or Continue so I know my save was checked (36, Q02).
2. As a Pana user, when I ask “How many dreams have I woven?”, I want my lifetime count even before starting a new winter so I can see my history (01, Q01).
3. As a Pana user, when I start my first winter, I want the broken Loom and starter jars so I can begin without setup (01, A01).
4. As a Pana user, when I miss the ring, I want a free retry by tap or keyboard so dexterity cannot lock me out (02, A02).
5. As a Pana user, when I open Orion's letter, I want the next socket and a restorable suggestion so I can learn the five layers (03, Q03).
6. As a Pana user, when I ask a visitor for a clue, I want their important traits highlighted so I can plan without spending AP (07, A03).
7. As a Pana user, when I accept, decline or leave a letter, I want to see which places remain so I can choose priorities (06–07, A04).
8. As a Pana user, when I have three accepted letters, I want to inspect the fourth and understand why I cannot accept it (06, E07).
9. As a Pana user, when I open the station menu, I want names, unlock dates and my previous position so I can find the next activity (04–05).
10. As a Pana user, when I start night, I want to know what will become unavailable so I can return to crafting before delivery (04, A05).
11. As a Pana user, when I inspect the Sleeping Sea, I want its promised find and price before spending so I can budget AP (08, Q04).
12. As a Pana user, when I gather, I want two credited finds and the correct AP total after a reload so my trip cannot disappear or reroll (09, A06).
13. As a Pana user, when I have only one AP, I want to see the map and a stall shortcut without being charged (08, E13).
14. As a Pana user, when I select an empty jar, I want a source and a shortcut to it so I can finish a known recipe (10, 15).
15. As a Pana user, when I change the quantity at the stall, I want a live remaining balance and a clear refusal if I cannot afford it (11, A07).
16. As a Pana user, when I run out of gold, I want today's free bundle and a clear claimed state so I can recover (11, A08).
17. As a Pana user, when I trade a pearl, I want the exact exchange and unchanged gold so I can trust the merchant (25, A09).
18. As a Pana user, when I open a blank Grimoire or search unsuccessfully, I want a route back to the Loom or a Clear action so I can continue (12–13, Q06).
19. As a Pana user, when I pin and load a recipe, I want an editable copy with shortages marked so I can reuse it without spending (12, 15, A10).
20. As a Pana user, when I reverse a pair, I want the match and ingredient contributions to change immediately so I can understand the consequence (14, 16–18, Q05).
21. As a Pana user, when I preview an unknown pair, I want a hint and a free Undo so I can experiment without spoiling its discovery (14, 20).
22. As a Pana user, when a standard dream is unstable, I want an announced warning and a safer substitute before paying so I keep my materials (19, E27).
23. As a Pana user, when I choose an experimental customer, I want to commit a low-stability weave with a visible warning so I can explore unusual recipes (19, A12).
24. As a Pana user, when I confirm a weave twice, I want one finished dream, one stock debit and one AP spent so a double tap is harmless (21, A12).
25. As a Pana user, when I deliver a dream, I want a fee, a trust change and a morning letter so I can see how the customer responded (22, A13).
26. As a Pana user, when I close with unfinished work, I want to compare fees and return or carry the letter so the penalty is predictable (23–24, Q08, A14).
27. As a Pana user, when I replace the shared root, I want all three fits to update for free so I can compare possible futures (26, Q07).
28. As a Pana user, when I have no stock or AP on the last night, I want the town's supplies to complete the Tree so I can still finish (26–27).
29. As a Pana user, when I change emphasis, I want the forecast and tie reason before sealing so I can choose deliberately (27–28, A15).
30. As a Pana user, when the town wakes, I want to revisit its new detail and my best dream after replay so this winter stays meaningful (29–30, Q09).
31. As a Pana user, when I pause for help or return to title, I want the same draft on return so I can play in short sessions (31–32, A11).
32. As a Pana user, when I change text, motion, audio or shortcuts, I want settings remembered and conflicts explained without losing my bindings (33–34, A16).
33. As a Pana user, when I accidentally select New game, I want Keep playing focused and my saved date visible so I can cancel safely (35, E22).
34. As a Pana user, when a save response is lost, I want the game to check the result before retrying so I cannot pay twice (37, Q10).
35. As a Pana user, when a read fails, I want Retry without a reset so I can continue my winter (36–37).
36. As a Pana user, when I play beside chat at 375 px, I want every action available by touch or keyboard above the composer so I can finish without chat (38).
37. As a Pana user, when I ask Pana to spend gold while a draft is open, I want the changed balance and my choices preserved so both views agree (11, 17, E03).
38. As a Pana user, when I reload a completed winter, I want one Book entry and the same ending so replay never replaces my collection (29–30, A15).

## 12. Acceptance

### Four technical boundaries

| Test through | What a passing result demonstrates | What remains to check elsewhere |
| --- | --- | --- |
| In-process Handler via `trick.call()` | Exact replies, business errors, migration compatibility, gameplay arithmetic and observable rollback through follow-up Queries | Host routing and rendering |
| Host-style execution through `scripts/run.sh` | Every Manifest Handler accepts real environment fields, converts Query strings and emits one JSON object on stdout | GUI interaction |
| Svelte store and App with Mock SDK | Loading, empty, failure, ready, confirmation, focus, refresh, stale responses and retry behavior | Actual persistence and final layout |
| Built Trick with Python and SQLite | Complete saves, real Handler integration, visual states at 375 px and desktop in light and dark themes | Whether a new player understands the game |

Use the existing Dreamsmith sample tests and the Pana Svelte notes example as patterns. Verify outcomes through public replies and visible controls. Keep a fixture for each error E00–E34, plus wrong types, missing fields, transport failure and invalid numeric Query strings. Compare real and mock responses against the same expected values. For rejected Events, query again and assert unchanged revision, gold, AP, stock, letters and dreams.

### Release scenarios

| Case | Exercise | Required observation |
| --- | --- | --- |
| T01 · Legacy and fresh | Open an empty installation and a version 1 installation with two dream rows. Reopen both twice. | Counts 0 and 2, no invented winter, settings persist, no duplicate migrations. |
| T02 · Tutorial | Repair, accept, preview, checkpoint mid-draft, reopen, weave the suggestion, reopen, deliver, close. | Match 92, 99 G payout, 219 G balance, one new dream, 6 AP on day 2, Orion's reply and map. |
| T03 · Order and precision | Run both Rowan examples, a repeated pair and a missing plus forbidden motif. | 88 vs 84, 138 vs 134 G, 253 G closing in the first example. Apply each adjacency per position, both penalties total 35 before clamping. |
| T04 · Stability and stock | Test standard T=19 and T=20, experimental T=19, a repeated ingredient one unit short and AP=0. | Only legal complete requests consume resources. Preview never changes revision. |
| T05 · Funds | Buy one STA from 120 G, attempt an excessive purchase, trade twice and claim two bundles on a zero-gold date. | 102 G after purchase, no partial debit, exactly one trade and one bundle. Two gold before overhead closes at zero. |
| T06 · Deadlines | Carry Rowan's crafted 88% match across two closings, then deliver. Test a fourth acceptance and a declined offer. | One 10% adjustment, 124 G once, no extra overdue multiplier, correct capacity and expiry. |
| T07 · Recovery | Lose the response after commit, retry the same ID, then reuse it with different Slots. Simulate a pre-commit failure too. | Original reply once per identical retry, E02 on conflicting input, no partial stock change, no duplicate dream. |
| T08 · Concurrent views | Open a quote, commit a purchase through chat, then submit the stale GUI intent. Hide, show and refresh. | E03, updated stock, preserved edits, no second spend, no hidden polling. |
| T09 · Discovery | Complete the single-winter route below and seal. | All 25 IDs can be earned. Repeat activity never increments an earned ID twice in a run. |
| T10 · Outcomes | Run all six fixtures, the free arrangement and ties with and without an emphasized leader. | Correct winner and explanation, seven units spent once, one distinct town detail and one entry per seal. |
| T11 · Hard winter | Skip optional work, exhaust gold, AP and stock, miss deadlines, spend MID and use town supplies. | Reach January 1 without an external guide or a forced restart. |
| T12 · Replay | Cancel replacement, confirm replacement, seal a later run and revisit the Book. | Cancel preserves everything. Replay resets current resources and trust, retains completed entries and settings. |
| T13 · Accessibility | Complete the tutorial by keyboard, touch and pointer. Inspect all 38 scenes, both themes and widths, larger type and reduced motion. | No inaccessible hotspots, obscured actions, lost focus, required audio, mandatory drag or color-only signals. |

For implementation releases run `npm run check`, `npm test` and `npm run verify`. Build the GUI from Svelte, preview against real Handlers, record both widths and themes, and check chat-originated changes through declared Events. Passing these checks on the current scaffold does not establish demo readiness.

### Reproducible inputs for the difficult cases

**T04.** Use day 4 or later with sufficient stock and AP. MOO → ORC → DUS → IDE → LAU yields stability 19. Confirm it for the Merchant and reject it for a standard customer. MOO → MEL → ORC → DUS → INK yields exactly 20 and is legal for both. Test the latter on a fresh accepted letter.

**T09.** Start a fresh installation with run ID 1. Repair, accept the listed letters, gather once before shopping on the indicated days, then buy only missing units for each recipe. Weave in order and deliver everything the same night. Skip barter. Use town supplies to seal. This exercise covers every reaction without needing a perfect match.

| Day | Route | Letters and ordered ingredients | Purchases | Revenue | Closing gold |
| --- | --- | --- | --- | --- | --- |
| 1 | — | ORI · MEL MOO LAU OCE PEA | 0 | 99 | 219 |
| 2 | Forest | CLK · MOO OCE MOO MEL STA **then** CAR · BUD LAU INK OCE PEA | 39 | 203 | 383 |
| 3 | Sea | ROW · ORC PEA MEL BUD SUN **then** ELA · MOO OCE ORC MEL STA | 98 | 237 | 517 |
| 4 | Library | MER · SHA KEY DUS BEL MOO | 72 | 125 | 565 |
| 5 | — | DRE · RAI MOS INK KTE MOO | 39 | 118 | 639 |
| 6 | — | KEE · LAU COI FOG IDE PEA | 38 | 192 | 788 |

Expect 12 reactions, 8 first replies including the January 1 letter, 3 routes, L01 and Y01. The Book should show 25 discoveries, eight dreams, Orion's 92% as best and 788 G. Apply overhead only from day 3.

**T10.** For exact ties, use controlled prior influence in a saved test fixture and the free arrangement's ingredients. Emphasize Renewal. With only Abundance at 92 and motifs Sea, Sea, Spark, Abundance and Imagination both score 27. Imagination wins on emphasis. With only Abundance at 80 and motifs Sea, Silence, Shadow, Abundance and Harmony both score 24. Mystery scores 23, so the fixed order selects Abundance.

### Human playtest

**Proposed protocol.** Recruit ten first-time players who enjoy crafting or story games. Split first exposure evenly between narrow and wide layouts. Give them one goal — “Help Somnara reach New Year's morning.” Allow the built-in guide and voluntary Pana use. Record chat use separately and include at least one full GUI-only pass per layout. No facilitator coaching during the measured attempt. Count restarts, external hints and dropouts. Include all ten starters in both denominators.

- At least **8/10** reach December 27 after delivering Orion's dream. At least **7/10** reach the Book without a facilitator or outside guide. Record unaided GUI-only finishes separately.
- Target **45–90 minutes** median active time to a first ending among finishers, excluding deliberate pauses. Record day of exit, AP left, missed letters, low-stock recovery and confusing warnings.
- Afterward ask players to explain why the swapped recipe changed, where the sailor's chart came from and why one future won. Record their words and the screens they revisited. Revise the relevant clue, cost or presentation and retest any repeated misunderstanding.

## 13. Milestones

| Milestone | Deliverable | Exit evidence |
| --- | --- | --- |
| **M1 · First morning** | One complete December 26 with Orion, a working Workshop, Loom, Vault, recipe, delivery, ledger and resumable save. Stop at the December 27 morning handoff. | T01–T02, tutorial double-submit recovery and a keyboard pass. Start from both a fresh and migrated installation. |
| **M2 · Living Workshop** | Map, gathering, stall, reactions, recurring visitors, searchable Grimoire, barter, late work and synchronized chat. | T03–T08 with Rowan's changed harbor visible after his reply. |
| **M3 · Seven nights** | Complete dated schedule, all 25 ingredients, eight visitors, reply branches, discovery triggers and day 6–7 handoff using a fixed test outcome until M4. | All scheduled content reachable. Verify T09 except the final seal and exercise every trust band. |
| **M4 · First Midnight** | Replace the test outcome with the complete Tree, six destinies, Book and replay. | T09–T12 pass end to end, including the no-resource path. |
| **M5 · Demo readiness** | Finish painted scenes, motion and sound alternatives, accessibility, balance and recovery. | All technical scenarios, T13 evidence, human playtest report and any required retests. |

## 14. Boundaries

**In this release.** One local active winter, one illustrated Workshop with Loom, Vault and Grimoire, three routes, a stall, one New Year celebration, six ending variants and immediate replay. The whole chapter is available at any real-world date. No calendar deadline, daily login or real-money economy.

**Deferred.** Standalone Godot builds, platform stores, the 30-day story, January 2–7, other annual events, post-story exploration, assistants, refining stations, farming, advanced research, nested dreams, inventory decay, procedural dialogue, cloud saves, multiplayer, monetization and release dates. Ending interactions are small epilogue details. They confer no advantage in another winter.

**Assumptions to validate.** The first nine regular ingredients retain the baseline numbers. Additional content, customer targets, tutorial constraints, phase transitions, 10% late fee, stock recovery, exact destiny formula and prototype dialogue are defaults for playtesting. Record revisions against the worked examples so design and engineering use the same values.

**Open platform questions.** No new host API is required by the proposed design. Verify Back, safe space above the composer, sound activation and event refresh on a real Pana host before release. Treat those as integration checks. If a host limitation is uncovered, document the observed behavior and resolve it through the project's Pana workflow before promising it.

**Delivery.** This document specifies the demo. It does not change the current Trick, publish issues, create artwork or ship a release.
