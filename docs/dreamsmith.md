GAME DESIGN DOCUMENT / DECEMBER 2026

Dreamsmith

## The Art of Forgotten Dreams

Collect the impossible. Craft the unimaginable. Transform a sleeping world.

A cozy dark-fantasy crafting and business strategy game for PC.

## The first playable experience

Dreamsmith: The First Midnight

Seven nights. One workshop. An entire town waiting to dream about its future.

## Document status

Version 0.1 \| 13 December 2026 \| Proposed design baseline

This document consolidates the original concept and New Year event into an actionable design. Numerical values, production scope, release targets and narrative details are hypotheses to validate through playtesting.

## Contents

01 Vision • 02 World & narrative • 03 Core loop • 04 Crafting • 05 Ingredients • 06 Customers • 07 Workshop & exploration • 08 Economy • 09 Progression & consequences • 10 New Year • 11 Seasonal calendar • 12 UX & art • 13 Demo • 14 Architecture • 15 Roadmap & QA

# 01 Vision & product identity

A crafting game where imagination has tangible consequences.

## High concept

Inherit a forgotten dream workshop in Somnara. Combine memories, landscapes, emotions, sounds and impossible objects into custom dreams. Customers return with stories, new opportunities and visible changes to the town. Build a sustainable business while discovering why the world is losing its dreams.

| Dimension        | Proposed direction                                                     |
|------------------|------------------------------------------------------------------------|
| Genre            | Cozy fantasy crafting, management, narrative strategy                  |
| Audience         | Players who enjoy experimentation, collection and relaxed optimization |
| Perspective      | 2D point-and-click; single-player, offline                             |
| Platforms        | Windows first; macOS and Linux after validation                        |
| Commercial model | Free demo; premium full game, indicative \$14.99–19.99                 |
| Session          | 15–30 minutes; demo target 45–90 minutes                               |

## Design pillars

- Discovery: ingredients behave consistently but reveal new interactions.

- Mastery: understand trade-offs rather than maximize every statistic.

- Entrepreneurship: earn, reinvest, specialize and manage limited resources.

- Consequences: customers and neighborhoods evolve through dreams.

## Differentiation

Potion Craft inspires tactile experimentation; Coffee Talk inspires recurring customers. Dreamsmith differentiates itself through order-sensitive dream weaving and persistent town evolution. No combat, compulsory online systems or real-time event lockouts.

# 02 World & narrative

Somnara sits at the boundary between the waking world and imagination.

## Premise

The previous Dreamsmith vanished, leaving an incomplete grimoire and a broken loom. Townspeople increasingly wake without remembering dreams. The player restores the craft, follows clues in commissioned dreams and uncovers the relationship between the town and the realm of possibilities.

| Chapter                 | Narrative and mechanical milestone                                      |
|-------------------------|-------------------------------------------------------------------------|
| I. Forgotten Workshop   | Restore the loom; serve ordinary customers; discover first reactions.   |
| II\. Town That Sleeps   | Follow recurring customers and identify the fading dream phenomenon.    |
| III\. Beyond the Mirror | Unlock dream-adjacent locations and unusual ingredient families.        |
| IV\. Dream Market       | Encounter competing artisans, trade and choose specializations.         |
| V. Last Dream           | Resolve the mystery through a communal dream; continue in sandbox mode. |

## Narrative rules

Dreams are fictional experiences, not medical treatments or guaranteed predictions. Customers retain agency over their choices. Outcomes are authored branches influenced by gameplay, not unrestricted generated dialogue. Failed commissions can lead to recoverable complications and new stories.

## Tone

Warm, curious, whimsical and occasionally uncanny. The mystery is expressed through fading colors, incomplete maps, familiar melodies and impossible architecture rather than graphic horror.

# 03 Core gameplay loop

Plan, craft, deliver, observe, repeat.

| Phase     | Player actions                                                    | Output                      |
|-----------|-------------------------------------------------------------------|-----------------------------|
| Morning   | Read letters; talk to customers; accept up to 3 commissions; shop | Orders, budgets, clues      |
| Afternoon | Gather or refine ingredients; weave and preview dreams            | Crafted dreams, discoveries |
| Night     | Deliver orders; resolve outcomes; harvest; close ledger           | Gold, trust, town changes   |

## Day rules

Start each day with six action points (AP). Gathering costs two AP; refining or crafting costs one AP. Browsing, dialogue, inventory management and previews are free. End the day explicitly; no real-time clock. Demo offers seven days; full game initially targets a 30-day story arc with post-story play.

## Order lifecycle

Available → Accepted → Crafted → Delivered → Resolved. An order has a deadline, budget, desired dream traits, requested motif, optional forbidden motif and customer clues. Declining orders is allowed. Missing deadlines reduces the order reward, not access to core gameplay.

## Moment-to-moment example

A sailor asks for a familiar sea and a new island. The player checks clues, purchases Ocean Whisper, adds a memory foundation and an adventurous landscape, previews stability, adjusts the awakening, delivers the dream and later receives a map fragment from the sailor.

# 04 Dream weaving system

A deterministic five-layer recipe puzzle, with discoverable interactions.

| Layer      | Function                                   |
|------------|--------------------------------------------|
| Foundation | Anchor the dream in a memory or idea.      |
| Landscape  | Define its setting and physical motifs.    |
| Emotion    | Shape the dominant feeling.                |
| Narrative  | Determine events and transitions.          |
| Awakening  | Define the final impression and stability. |

## Resolution rules (prototype)

Each ingredient has seven signed attributes: serenity, wonder, nostalgia, adventure, imagination, mystery and stability. Start with stability 20 and other traits 0. Add each ingredient vector; apply a 1.35 multiplier to its layer-associated trait (nostalgia, adventure, serenity, imagination, stability respectively). Apply adjacency reactions, then round and clamp each trait to 0–100.

Compatibility = clamp(100 − weighted mean absolute deviation from target − motif penalties, 0, 100). Weights default to 1; critical traits use 2. Missing required motif: −15; forbidden motif: −20. Stability below 20 prevents standard delivery until refined; experimental orders can accept it. Preview shows exact known properties and flags undiscovered reactions.

| Ordered reaction          | Effect                                        |
|---------------------------|-----------------------------------------------|
| Moonlight → Ocean Whisper | Moonlit voyage: +10 serenity, +10 stability   |
| Ocean Whisper → Moonlight | Distant tide: +10 nostalgia, +10 mystery      |
| Melody → Stardust         | Celestial chorus: +15 wonder                  |
| Orchid → Silent Pearl     | Quiet imagination: +15 stability, −10 mystery |

A recipe is the ordered ingredient IDs plus modifiers. Same inputs and context yield the same result. First discovery is logged; preview does not consume resources. Craft confirmation consumes ingredients and AP atomically.

# 05 Ingredients & recipes

A small, expressive catalog before expanding content volume.

Vector order: serenity / wonder / nostalgia / adventure / imagination / mystery / stability. Values and costs below are provisional prototype data.

| Ingredient         | Family      | Vector                | Gold |
|--------------------|-------------|-----------------------|------|
| Moonlight Fragment | Celestial   | 30/10/0/0/5/5/20      | 8    |
| Forgotten Melody   | Memory      | 5/10/35/0/10/5/5      | 12   |
| Midnight Orchid    | Botanical   | 0/20/0/5/35/15/−15    | 15   |
| Ocean Whisper      | Elemental   | 10/15/5/35/5/0/5      | 10   |
| Stardust           | Celestial   | 0/35/0/15/20/15/−5    | 18   |
| Silent Pearl       | Void        | 20/−5/−10/−5/−5/10/30 | 9    |
| Dust of Yesterday  | Temporal    | 5/0/40/0/15/15/−10    | 20   |
| Bottled Laughter   | Emotion     | 25/15/10/5/10/−10/10  | 7    |
| Unborn Idea        | Imagination | 0/20/0/10/40/15/−10   | 16   |

## Inventory and collection

Ingredients stack by ID and quality. Common ingredients are renewable; rare materials come from events, exploration and trust rewards. Demo uses fixed quality and no decay. Full game may add aging, lunar affinities and storage mutations after the core puzzle is proven.

## Grimoire

Records ingredient origins, known vectors, ordered reactions, completed recipes, customer preferences and discoveries. Players can pin recipes, compare outcomes and reproduce a saved recipe only if all resources are available. Target 25 notable demo discoveries and 50 in the initial full-game content set.

# 06 Customers & commissions

Recurring characters give strategic choices emotional meaning.

| Character          | Request / arc                     | Reward or consequence               |
|--------------------|-----------------------------------|-------------------------------------|
| Orion, astronomer  | Peaceful voyage among stars       | Observatory and celestial resources |
| Elara, painter     | A world never imagined            | Gallery and colorful town details   |
| Rowan, sailor      | Familiar sea, undiscovered island | New map fragments and coast routes  |
| Nameless Merchant  | Dreams of impossible people       | Rare barter ingredients             |
| Dreamless One      | Experience a first dream          | Clues to central mystery            |
| Clockmaker         | A world without clocks            | Preservation upgrade                |
| Cartographer       | A place not yet on maps           | Exploration unlock                  |
| Keeper of Years    | Remember a forgotten tradition    | Ancient recipes                     |
| Spirit of Tomorrow | A first possible future           | Future ingredient discovery         |

## Trust and dialogue

Each character has trust 0–100, a story stage and known preferences. Strong fulfillment unlocks optional follow-up scenes; weaker results offer a retry or alternate branch. Dialogue choices reveal motifs or negotiate constraints without consuming AP.

## Commission tiers

Routine orders pay modest gold and teach traits. Personal orders require specific motifs and unlock character arcs. Luxury orders have tighter targets and better rewards. Communal commissions require multiple scenes and change districts. Experimental customers tolerate unusual results.

# 07 Workshop & exploration

Tactile stations, strategic gathering and a growing home base.

| Station           | Role / scope                                 |
|-------------------|----------------------------------------------|
| Dream Loom        | Main crafting interface; demo                |
| Grimoire          | Recipes, clues and discovery journal; demo   |
| Dream Vault       | Inventory and storage; demo                  |
| Memory Distillery | Refine memory ingredients; full game         |
| Emotional Furnace | Tune emotion vectors; full game              |
| Echo Chamber      | Capture melodies; full game                  |
| Observatory       | Celestial harvests; full game                |
| Dream Garden      | Renewable resources and mutations; full game |
| Dream Mirror      | Enhanced preview; later upgrade              |

## Exploration locations

Whispering Forest: plants and thoughts. Sleeping Sea: ocean memories and pearls. Library of Unwritten Books: ideas and melodies. Celestial Ruins: stardust and time. Market of Echoes: barter. Fields of Tomorrow: possibilities. Endless Staircase: advanced discoveries.

Demo includes three destinations as illustrated map nodes. Each visit offers a predictable base yield plus a seeded bonus. Full game introduces weather and lunar conditions. No combat or expensive traversal environments are required.

## Workshop growth

Restore visual details, buy storage capacity, improve preview clarity and unlock automation later. Assistants reproduce known recipes only; they never make major narrative decisions for the player.

# 08 Economy & balance

Gold is a planning constraint, not a punishment for experimentation.

| Parameter            | Initial tuning                                  |
|----------------------|-------------------------------------------------|
| Starting gold        | 120 G                                           |
| Starting stock       | 2 each of 6 common ingredients                  |
| Daily overhead       | 5 G; waived on first two days                   |
| Order payout         | round(base reward × (0.5 + compatibility/100))  |
| Routine base reward  | 70 G                                            |
| Personal base reward | 100 G                                           |
| Luxury base reward   | 150 G                                           |
| Trust change         | +8 at ≥85; +4 at 70–84; 0 at 50–69; −3 below 50 |
| Recovery             | Free daily common ingredient bundle when broke  |

## Worked example

An order with base reward 100 G and compatibility 82 pays 132 G. If five ingredients cost 55 G, contribution profit is 77 G before daily overhead. With 5 G overhead, net is 72 G assuming no other transactions. Ingredients gathered for free still have an opportunity cost in AP.

## Strategic paths

Routine orders provide reliability; luxury commissions require expensive stock; research trades short-term profit for discoveries; gardening reduces costs; trade contracts provide predictable demand. Avoid dominant strategies by balancing order availability, opportunity costs and ingredient supply.

## Balancing targets

A novice should fulfill at least one order daily without guides. Failed attempts should be recoverable. Expert players should improve profit through knowledge, not repetitive grinding. Test average compatibility, bankruptcy recovery, unused inventory and earnings per AP.

# 09 Progression & living town

Dreams leave traces that become tomorrow’s opportunities.

## Research branches

Memory Arts unlocks historical motifs and restoration. Emotion Arts improves precision and shared dreams. World Weaving expands landscape combinations and nested worlds. Research uses discovery points from novel reactions and story milestones, not repetitive crafting.

| Town influence | Examples of visible changes             |
|----------------|-----------------------------------------|
| Discovery      | New routes, explorers, maps             |
| Abundance      | Gardens, botanical suppliers            |
| Imagination    | Murals, impossible architecture         |
| Prosperity     | Merchants, auctions, upgrades           |
| Harmony        | Public gardens, cooperative commissions |
| Mystery        | Unusual visitors, secret locations      |

Each delivered dream contributes influence to at most two domains based on its highest relevant traits, compatibility and motifs. For the full game, thresholds of 25/60/100 points unlock authored district stages. The demo uses one final New Year transformation with six possible variants. Multiple domains can coexist; no path is objectively best.

## World feedback

Show consequences in the town window, customer letters, map icons, new supplier stock and follow-up commissions. Changes must be legible and attributable to player decisions. The Book of Years records major outcomes and enables reflection without requiring a perfect score.

# 10 New Year: A Thousand Tomorrows

Flagship event and the foundation of The First Midnight demo.

Annual celebration runs December 26 to January 7 in the fictional calendar. The seven-day demo covers December 26 to January 1; the full event includes the epilogue through January 7. No real-world attendance requirement.

| Exclusive resource           | Function                              |
|------------------------------|---------------------------------------|
| Fragment of the Final Second | Connect past and future scenes        |
| Seed of Tomorrow             | Introduce a possible future landscape |
| Bottled Midnight             | Amplify wonder and anticipation       |
| Unwritten Promise            | Enable alternate narrative branches   |
| Echo of the Passing Year     | Inherit traits from completed dreams  |

## Tree of Possibilities

Unlock a communal dream with one shared foundation and three future branches: growth, discovery and renewal. Each branch uses two ingredients and a motif. Branch compatibility is evaluated against a distinct town aspiration; the common foundation affects all three. The player selects which completed branch to emphasize, and the town responds to the highest combined domain score.

## Destiny resolution

Six domains correspond to the town influence paths. Proposed scoring: 60% final dream domain affinity, 25% prior event commission influence, 15% chosen branch alignment. Show a forecast before confirmation. Resolve ties by player-selected emphasis, then fixed domain order. All endings award a distinct visual transformation and future gameplay benefit.

## Book of Years

Record the player’s best dream, discovered recipes, completed stories, gold balance, chosen destiny and illustrated town state. The first entry is the demo’s collectible ending screen.

# 11 Annual event calendar

Seasonal variety without live-service pressure.

| Month     | Event                 | Distinct activity                     |
|-----------|-----------------------|---------------------------------------|
| January   | Thousand Tomorrows    | Branching futures and town destiny    |
| February  | Two Moons             | Shared friendship dreams              |
| March     | Awakening Garden      | Plant growth and ingredient mutations |
| April     | Impossible Things     | Unexpected motif combinations         |
| May       | Forgotten Library     | Reconstruct lost stories              |
| June      | Endless Sun           | Adventure commissions                 |
| July      | Sleeping Ocean        | Underwater landscapes                 |
| August    | Falling Stars         | Celestial collection                  |
| September | Harvest of Memories   | Archive and restore memories          |
| October   | Masquerade of Shadows | Mystery and unusual visitors          |
| November  | Feast of Gratitude    | Community commissions                 |
| December  | Eternal Lanterns      | Gifts and collective celebration      |

## Event policy

Only New Year is committed for the demo. Other events are expansion candidates, not promised launch features. All events recur in the game calendar and can be replayed via an unlocked event mode. No limited-time purchases or daily login streaks.

# 12 UX, art & audio direction

A warm antique workshop against a mysterious indigo sky.

## Screen inventory

| Screen           | Key information                                           |
|------------------|-----------------------------------------------------------|
| Workshop         | Day, AP, gold, active orders, station hotspots            |
| Customer counter | Portrait, dialogue, target clues, accept/decline          |
| Dream Loom       | Five slots, inventory, trait chart, reaction log, preview |
| Grimoire / Vault | Search, filters, recipe history, ingredient counts        |
| Town map         | Destinations, AP cost, expected yield, changes            |
| Ledger / end day | Revenue, costs, deadlines, outcomes                       |
| New Year tree    | Shared foundation, branches, destiny forecast             |

## Visual language

Hand-painted 2D backgrounds; Art Nouveau borders; brass instruments, aged parchment, deep indigo, lavender and warm amber. Suggested palette: \#24243E, \#493B76, \#C6A46C, \#E8DFC9, \#78B3A9. Animate floating particles, bottled light, clock hands and subtle weather. Dream previews use layered illustrated motifs rather than individually rendered scenes.

## Audio and accessibility

Ambient instrumental score, glass chimes, quiet mechanical clicks and seasonal motifs. Separate volume controls, reduced motion, scalable text, keyboard navigation, remappable shortcuts, captions and patterns/icons alongside color-coded traits. Avoid flashing effects. Provide clear undo for unconfirmed crafting changes.

# 13 Playable demo: The First Midnight

Seven in-game days, one satisfying complete story.

| Day    | Milestone                                             |
|--------|-------------------------------------------------------|
| Dec 26 | Restore workshop; tutorial order; learn trait preview |
| Dec 27 | Unlock gathering and first adjacency reaction         |
| Dec 28 | Meet painter and sailor; choose commission priorities |
| Dec 29 | Market of Memories; barter and rare recipes           |
| Dec 30 | Special commissions; unlock Tree of Possibilities     |
| Dec 31 | Collect Bottled Midnight; weave communal dream        |
| Jan 1  | Reveal town destiny, ledger and Book of Years         |

## Scope and acceptance

One interactive workshop, three stations, three map nodes, 20 regular and five event ingredients, eight recurring customers selected from the nine concepts, 25 discoveries, six ending variants, one save slot plus autosave and a tutorial. Target 45–90 minutes, with immediate replay available.

The demo must allow completing all seven days without a guide, previewing an order-sensitive reaction, buying and gathering ingredients, receiving at least one customer follow-up, and reaching a valid ending even after poor early choices. Scope excludes assistants, complex farming, nested dreams, full annual calendar and procedural dialogue.

## Release positioning

A free standalone demo could validate interest in Dreamsmith. New Year 2027 is an aspirational theme opportunity, not a guaranteed launch date; ship only after the core loop and usability are tested.

# 14 Technical design

Offline-first, deterministic and data-driven.

## Proposed stack

Godot 4, GDScript, 2D scenes, Godot Resources or validated JSON for content, local versioned save files. Start with Windows builds; validate macOS/Linux packaging separately. No LLM or remote service required during play.

| Module              | Responsibility                                          |
|---------------------|---------------------------------------------------------|
| CraftingEngine      | Pure recipe calculation, reactions, motif checks        |
| Economy / Inventory | Atomic transactions, stock validation, ledger           |
| DayManager          | AP, phases, deadlines, deterministic day transitions    |
| Order / Dialogue    | Authored orders, clues, trust and story conditions      |
| WorldState          | Influence, district stage, event and ending resolution  |
| ContentRegistry     | Stable IDs, schema validation, localization keys        |
| SaveService         | Versioned saves, backup, migration, RNG seed            |
| UI scenes           | Present state and commands; no duplicate business rules |

## Data model

Ingredient(id, family, vector, cost, motifs); Reaction(id, orderedPair, delta, conditions); Recipe(slots, modifiers); Order(id, customerId, target, weights, motifs, deadline, baseReward); Customer(id, trust, storyStage); WorldState(day, AP, gold, inventory, influence, eventFlags, rngSeed); Save(version, state, ledger, discoveries).

Use seeded random generation only for explicitly variable gathering and order scheduling. Persist seed and state. Save at day boundaries and after committed transactions; write to temporary file then atomically replace the active save. Validate content references during startup and in CI.

# 15 Production roadmap & validation

Prioritize playable systems before content volume.

| Milestone          | Deliverables / exit criteria                                                        |
|--------------------|-------------------------------------------------------------------------------------|
| M0: design lock    | Agree core rules, UX wireframes, data schema; confirm scope                         |
| M1: greybox        | Five-slot crafting, preview, inventory, 3 orders; deterministic tests pass          |
| M2: vertical slice | One polished day, 8 ingredients, dialogue, ledger, save; external playtest          |
| M3: event alpha    | Seven days, 25 ingredients, eight characters, six endings; playable start to finish |
| M4: beta           | Art/audio, accessibility, balance, localization prep, regression testing            |
| M5: demo release   | Stable builds, store assets, feedback process, release checklist                    |
| M6: full game      | Expand story, stations, research, town districts and selected events                |

## QA and success criteria

Unit-test vectors, ordered reactions, clamping, payout, transaction rollback, tie resolution and save migration. Integration-test every ending, missed deadlines, insufficient stock, zero gold and interrupted saves. Playtest comprehension of trait targets and order effects; provisional goals: 80% tutorial completion and 70% unaided demo completion in a small test cohort.

## Open decisions and risks

Validate whether the five-layer puzzle is sufficiently tactile, whether exact targets reduce discovery, how much illustration is feasible, and whether three branches feel meaningful. Confirm title availability, actual budget, team capacity, final platform support, content licensing and price before commercial release. All schedule and balance figures are provisional.
