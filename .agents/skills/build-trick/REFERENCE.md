# Building a trick: the technical reference

The steps of building a trick, by part. The flow in [SKILL.md](SKILL.md) decides **when** each runs; `implement` follows the section a ticket needs. See the [Pana contributor guide](https://github.com/juanelojga/pana-system-design/blob/c7f4e4ad675303904c252173b8c78768625aefd6/docs/build-a-trick.md).

## Existing scaffold

Use `com.juanelojga.dreamsmith` wherever a command takes `<id>`. Run commands at the repository root. Paths such as `ui/` and `backend/` are relative to the trick folder. Read the current manifest and runtime `SKILL.md` before editing.

## Handlers and components

1. Run once per event and per query:
   ```bash
   npm run trick:add -- <id> event <name> --field key:type [--field ...]
   npm run trick:add -- <id> query <name> [--field key:type] [--returns object|array] [--no-gui]
   ```
   Use `--no-gui` for handlers that only the agent calls.
2. Add the design components the screen uses:
   ```bash
   npm run trick:add -- <id> component <id> [<id> ...]
   ```
3. To remove a handler, run `npm run trick:remove -- <id> event <name>` or `npm run trick:remove -- <id> query <name>`. Resolve every item it lists for manual cleanup.
4. Keep `overview` as a cheap row count and smoke test.
5. Run `npm run trick:check -- <id>` after each change. Resolve any drift, then clear all `TODO(trick:add)` warnings before verification.

## Backend

Edit `backend/app.py` only. Never edit `pana_trick.py`.

- **Migrations**: append to `MIGRATIONS`. Never edit a step that shipped.
- **Reading fields**: `trick.payload(key, type)` for events, `trick.param(key, type)` for queries.
- **Storage and errors**: write with `with trick.db() as conn:` using `?` placeholders. Raise `Fail("<words the person understands>")` for bad input.
- **Reply**: return a dict, or `None`.

Tests:

- **Unit tests** go in `tests/backend/test_app.py` and use `trick.call()`.
- **Integration stubs** in `tests/backend/test_handlers.py`: replace each `TODO(trick:add)` with real values and exact assertions.
- **Coverage**: the happy path, every `Fail`, and the reply's shape.

## GUI

Work in `ui/src/`. Never touch `gui/`.

- **API types**: in `api.ts`, replace each `XxxReply` stub type with the real fields, and unwrap the reply the way `overview` does.
- **State**: for data that can change in chat, use a `$state` store that refreshes on `mano-trick-data-changed`, on visibility, and every 10 s while visible.
- **States**: design loading (Skeleton), empty (an EmptyState that says what to ask Pana), error (a Banner with Try again) and ready.
- **Markup**: copy the markup from the design system examples listed in the [Pana references](../../../docs/agents/platform.md).
- **Component JS**: for components whose JS binds to an element, use `use:pana={['PanaX', ...]}` and declare the global in `ui/src/pana.d.ts`.
- **Data**: render it as text, never with `{@html}`.
- **Tests**: update `App.test.ts` and the store test for the new screen. vitest runs them.

## Mock and SKILL.md

- **Mock** (`ui/src/dev/mock-sdk.ts`): give each handler the same behaviour and the same error strings as `app.py`. Replace the seed data with realistic data. Exercise the matching SDK calls for any new events.
- **`SKILL.md`**: one line per event and query, giving the fields, the reply and **when to use it**, in the words the person would say. Add one line on what the screen shows. Make the frontmatter `description` specific.

## Verify

Run these, and fix anything that fails before moving on:

```bash
npm run format
npm test
npm run check
npm run verify
```

Then preview the built trick with the real handlers:

1. Run `npm run trick:preview -- <id>` and open the URL it prints in a browser.
2. If the trick has events, add data through a declared event as the agent would.
   ```bash
   curl -X POST -d '{...}' http://127.0.0.1:<port>/tricks/<id>/_api/events/<event>
   ```
3. Reload, then check the page at `?theme=light` and `?theme=dark`, at a width of 375 px and on desktop.
4. Take a screenshot as proof.

## Ship

1. Work on a feature branch from `origin/main`.
2. Include both `ui/` and the rebuilt `gui/` for screen changes. Leave the manifest version unchanged unless releasing.
3. Follow [pr](../pr/SKILL.md) for a draft against `main`. Push and open it only when Juan asks.
4. Report confirmed install status. Once installed, offer to test chat behavior using [ask-pana](../ask-pana/SKILL.md) with Juan’s approval.

## Rules

- Never hand-edit handler names across files: use `trick:add`, then `trick:check`.
- Never skip `--strict`: a leftover `TODO(trick:add)` means something unfinished would ship.
- When a platform fact is missing (the SDK, Backstage, validator limits), use the `ask-pana` skill. Never invent one.
