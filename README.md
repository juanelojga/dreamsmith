# Dreamsmith

Dreamsmith is a cozy fantasy crafting game in development as a Pana extension, called a **trick**. In the sleeping town of Somnara, you inherit a workshop with a broken loom and an unfinished grimoire.

In **The First Midnight**, you take commissions from townspeople, weave memories and emotions into dreams, and see how your deliveries change the town. The [gameplay spec](docs/dreamsmith-spec.md) covers the crafting rules, characters and progression.

## Play the first morning

1. Start a new [Workshop](com.juanelojga.dreamsmith/) with 120 G, 6 AP and six kinds of ingredients. Drag the shuttle to the ring or select each in order to mend the Loom for free.
2. Open Orion’s seal. Meet him for a free clue, then accept his Commission and choose **Preview at Loom**. An accepted letter holds one of three counter places until delivery.
3. Fill the five sockets, or choose **Restore suggestion** to try Forgotten Melody, Moonlight Fragment, Bottled Laughter, Ocean Whisper and Silent Pearl. The suggested order scores 92%. Review the cost and confirm **Weave now** to spend one of each ingredient and 1 AP.
4. In the Workshop, choose **Begin night** and review Orion’s dream. **Hold** returns to the ledger. **Deliver** pays 99 G, adds 8 trust and 92 Harmony, and closes crafting until dawn.
5. Review **Transfers** and choose **End day**. Overhead is waived for the first two days. Orion’s reply arrives on day 2 with a telescope in the window, 219 G and 6 AP. Open a highlighted letter or choose **All visitors** to meet all eight neighbors.

Later, you can leave an offer open or decline it that day without losing trust. The ledger compares both fees before unfinished work becomes late. Carrying a letter reduces the fee once and keeps its counter place. From the third close, overhead takes up to 5 G, capped at the available balance.

The [first morning verification report](docs/m1-verification.md) covers fresh and upgraded saves, interrupted actions and screenshots in both themes.

## Saves and stations

New game asks before replacing an active save. Starting over keeps settings, the lifetime dream count (including older installations) and Book of Years pages. It clears the old draft and personal stories.

After repair, open the Vault to inspect any of the 25 jars, including empty ones. Take to Loom carries a selection without reserving stock. After Orion’s reply, the map shows each route’s guaranteed find and possible bonuses. The stall lets you compare prices, check a free bundle and review a barter. These views are read-only. Town supplies appear separately when the Midnight Tree blooms.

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
