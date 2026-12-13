# Dreamsmith

Dreamsmith is a Pana trick in [com.juanelojga.dreamsmith/](com.juanelojga.dreamsmith/). Its [manifest](com.juanelojga.dreamsmith/manifest.json) and [runtime instructions](com.juanelojga.dreamsmith/SKILL.md) describe the current behavior. The [design document](docs/dreamsmith.md) describes planned gameplay.

## Workflow

- For a new feature, handler, screen or behavior fix, start with [build-trick](.agents/skills/build-trick/SKILL.md). Agree on the design through [grill-with-docs](.agents/skills/grill-with-docs/SKILL.md) before implementation. Use the [glossary](GLOSSARY.md) and [domain guide](docs/agents/domain.md) to record decisions.
- For specs and tickets, follow the [Dreamsmith issue tracker guide](docs/agents/issue-tracker.md).
- For changes to developer skills or agent instructions, use [writing-for-agents](.agents/skills/writing-for-agents/SKILL.md). Keep each skill in `.agents/skills/<name>/` and link `.claude/skills/<name>` to `../../.agents/skills/<name>`. Preserve explicit invocation settings for both tools.
- For reviews use [trick-review](.agents/skills/trick-review/SKILL.md). For PRs use [pr](.agents/skills/pr/SKILL.md). Branch from and target `main` in this repository. Push and open a PR only when requested.

## Rules

- Add or remove handlers with `npm run trick:add -- com.juanelojga.dreamsmith …` and `npm run trick:remove -- com.juanelojga.dreamsmith …`. Preserve the `pana:<marker>` comments. Follow the [technical reference](.agents/skills/build-trick/REFERENCE.md) for the manifest, Python, API, mock, chat instructions and tests.
- Edit `ui/` and run `npm run build`. Commit generated `gui/` alongside its source. Pana serves the built files directly.
- Keep the shared `backend/pana_trick.py` intact. Use only the Python 3.12 standard library in handlers, SQL placeholders and `Fail` for business errors. Write only the JSON reply to stdout. Append migrations after existing ones.
- Declare query parameters as strings and convert them with `trick.param(key, int)` when needed.
- Render user data as text in Svelte. Keep the Pana component markup, roles, ARIA attributes and data attributes intact.
- Consult the [Pana references](docs/agents/platform.md) for SDK, design system and host behavior. Follow [ask-pana](.agents/skills/ask-pana/SKILL.md) for unresolved questions and get authorization before messaging Pana.
- Leave the manifest version unchanged unless a release is requested.

## Checks

Run `npm run check` for skill discovery and strict handler checks. Before committing, run `npm test` and `npm run verify`. For screen changes, preview the built trick in both themes at mobile and desktop widths.
