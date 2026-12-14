# Dreamsmith

Dreamsmith is a cozy fantasy crafting game in development as a Pana extension, called a **trick**. In the sleeping town of Somnara, you inherit a workshop with a broken loom and an unfinished grimoire.

The planned first chapter, **The First Midnight**, spans seven nights. You’ll take commissions from townspeople, weave memories and emotions into dreams, and see how each delivery changes the town. The [game design document](docs/dreamsmith.md) covers the crafting rules, characters, and progression.

## What works today

The [Dreamsmith trick](com.juanelojga.dreamsmith/) can start a Workshop or continue a saved one. New game asks before replacing an active save. Starting over keeps your settings, lifetime dream count (including older installations) and Book of Years pages. It clears the old draft and personal stories. The first morning opens with a broken Loom, 120 G, 6 AP and six starter jars. Drag the shuttle to the ring or select them in order to mend the Loom for free and reveal Orion’s letter. Open the seal or choose Correspondence to inspect the request, motifs and target traits. Open Meet to ask for a free clue without reserving a place. A crafted dream shows its match, projected payout and trust change. Accept a Commission to save its clue and reserve one of three places until delivery. Later keeps the offer open. Decline closes it for today without costing trust. Orion’s first letter cannot be declined. Accept it to see the first socket and suggested recipe. Weaving is still planned.

After repair, open the Vault to inspect any of the 25 jars, including empty ones. Take to Loom carries a selection without reserving stock. In a save past Orion’s lesson, the map shows each route’s guaranteed find and possible bonuses. The stall lets you compare prices, check a free bundle and review a barter. These views are read-only. Town supplies appear separately when the Midnight Tree blooms.

The Loom and Midnight Tree share a checkpoint. Edits save after 500 ms of inactivity and when leaving a station. Practice drafts keep their empty Commission and neither station reserves ingredients. Open Pause to save and return to the title. Continue shows the saved station and lets you resume editing. When chat changes the Workshop during an edit, load the saved version or review your draft against the latest supplies.

## Run locally

Use Node.js 22 or later, Python 3.12, and [uv](https://docs.astral.sh/uv/). From the repository root, initialize the Pana Design System submodule and install the JavaScript dependencies.

```sh
git submodule update --init --recursive
npm ci
```

For UI development, run `npm run dev` and open the URL Vite prints. This mode uses a mock Pana SDK and reloads when you edit the source. If Linux reports a file watcher limit, run `CHOKIDAR_USEPOLLING=1 npm run dev`.

To try the built interface with the Python handlers and a local SQLite database, run both commands below and open the preview URL printed in the terminal.

```sh
npm run build
npm run preview
```

## Work on the trick

| File or directory | Purpose |
| --- | --- |
| [manifest.json](com.juanelojga.dreamsmith/manifest.json) | Declares the trick ID, entry point, events, and queries. |
| [SKILL.md](com.juanelojga.dreamsmith/SKILL.md) | Tells Pana when to call each handler in chat. |
| [ui/src/](com.juanelojga.dreamsmith/ui/src/) | Contains the Svelte and TypeScript interface and mock SDK. |
| [backend/app.py](com.juanelojga.dreamsmith/backend/app.py) | Defines Python handlers and SQLite migrations. |
| [gui/](com.juanelojga.dreamsmith/gui/) | Contains the built files Pana serves directly. |

Edit the interface in `ui/src/`, run `npm run build`, and commit the generated `gui/` alongside the source. For handler changes, use `npm run trick:add` or `npm run trick:remove` with the trick ID `com.juanelojga.dreamsmith`. The [Pana contributor guide](https://github.com/juanelojga/pana-system-design/blob/c7f4e4ad675303904c252173b8c78768625aefd6/docs/build-a-trick.md) covers the command syntax.

## Working with coding assistants

Start with [AGENTS.md](AGENTS.md) and the [build-trick workflow](.agents/skills/build-trick/SKILL.md). Codex reads the [shared skills](.agents/skills/) directly. Claude Code imports the same instructions through [CLAUDE.md](CLAUDE.md) and uses symlinks in `.claude/skills/`. The trick’s own [SKILL.md](com.juanelojga.dreamsmith/SKILL.md) tells Pana how to use Dreamsmith in chat.

See the [glossary](GLOSSARY.md), [issue tracker guide](docs/agents/issue-tracker.md), and [Pana references](docs/agents/platform.md) for project conventions.

## Check changes

- `npm test` runs the UI and Python tests.
- `npm run check:skills` checks shared skills, invocation settings, and Claude Code links.
- `npm run check` runs the skill check and checks that the manifest, handlers, mock SDK, and chat instructions agree.
- `npm run verify` checks skills and handler consistency, lints and type-checks the trick, then rebuilds the GUI and flags stale output.

The template and build tools come from [pana-system-design at c7f4e4a](https://github.com/juanelojga/pana-system-design/tree/c7f4e4ad675303904c252173b8c78768625aefd6).
