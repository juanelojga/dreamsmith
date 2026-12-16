# Dreamsmith and Pana tricks

Use these terms when discussing [Dreamsmith](docs/dreamsmith.md) and its Pana integration.

## Language

### Dreamsmith

**Workshop** is the place in Somnara where the Dreamsmith weaves dreams.

**Loom** is the workshop tool for combining ingredients into a dream.

**Draft** is the editable arrangement of five **Loom** sockets. A practice draft has no **Commission**.

**Recipe** is a recorded sequence of five ingredients in socket order. Reusing it costs the same ingredients and action point.

**Dream** is a completed weave for one **Commission**. Several dreams can share a **Recipe**.

**Checkpoint** keeps the current station and selection together with unfinished work at the **Loom** and the Midnight Tree. Neither draft sets aside ingredients.

**Preview** is a free comparison of a **Draft** against a **Commission** or in practice. It reserves no ingredients and earns no discoveries.

**Reaction** is the effect of two neighboring ingredients in a particular order. A loose thread marks an undiscovered **Reaction**.

**Vault** holds the ingredients the Dreamsmith owns. Each jar tracks one ingredient, even when empty.

**Town supplies** are the seven ingredients the town sets aside for the Midnight Tree when it blooms. This reserve is separate from the **Vault**.

**Commission** is a visitor's request for a dream. The visitor's letter records its terms and progress.

**Counter place** is one of three spaces a **Commission** occupies from acceptance until delivery.

**Ledger** records a **Workshop** day’s gold, ingredients and action points. It projects the balance until the day closes.

**Dawn** opens the next **Workshop** day. Visitors reply in delivery order, unfinished **Commissions** keep their places, and up to four new letters are highlighted for the day.

**Receipt** is the record of a successful **Event**. It confirms the original outcome even after the **Workshop** changes.

**Cycle** is the stretch of play from opening the **Workshop** or celebrating Midnight until the next celebration.

**Book of Years** is the collection of completed **Cycles**, with one page per celebration across all **Workshops**.

### The platform

**Pana**:
The personal AI agent a **Trick** runs inside. It talks with the person in chat and shows a **Trick**'s **GUI** next to it.
_Avoid_: the bot, the assistant

**Trick**:
An app inside **Pana**: a folder holding a **Manifest**, a **Trick SKILL.md**, **Handlers** and a **GUI**.
_Avoid_: plugin, extension, app (on its own)

**Backstage**:
The service that installs **Tricks** from configured repositories onto a **Pana**.

**Channel**:
Which build of a **Trick** a **Pana** runs. Check the Backstage configuration before assuming a branch is deployed.

### Inside a trick

**Manifest**:
The `manifest.json` of a **Trick**, and the source of truth for its **Handlers**.

**Handler**:
A named entry point of a **Trick** that the agent and the **GUI** both call. Every **Handler** is an **Event** or a **Query**.

**Event**:
A **Handler** that changes data, with typed fields. After every **Event**, **Pana** tells the **GUI** that data changed.
_Avoid_: action, command, mutation

**Query**:
A **Handler** that reads data, with params that arrive as strings.
_Avoid_: getter, fetch

**Overview**:
The cheap row-count **Query** every **Trick** keeps, used as a smoke test.

**Trick SKILL.md**:
The instructions that tell **Pana** what each **Handler** does and when to use it, in the words a person would say.

**GUI**:
The screen **Pana** shows for a **Trick**, built from the Svelte source in `ui/` into `gui/`.
_Avoid_: frontend, UI (for the built screen)

**Mock SDK**:
The fake **Pana** the **GUI** runs on in development. It gives the same replies and errors as the real **Handlers**.

**Pana Design System**:
The components, tokens and templates every **GUI** is built from.

### The flow

**Spec**:
The GitHub issue that describes one **Trick**, or one change to it, after a grilling session.

**Ticket**:
One vertical slice of a **Spec**: a GitHub sub-issue that usually delivers one **Handler** end to end.
