---
name: build-trick
description: Develop Dreamsmith as a Pana trick. Use for a new feature, handler, screen or behavior fix. Start with the design interview and follow the workflow through tests, review and a PR.
---

# Build a trick

This is the entry point for all trick work: a new trick, a change to one, or a bug fix that changes behaviour. It routes through the flow below. The technical steps live in [REFERENCE.md](REFERENCE.md). See the [Pana contributor guide](https://github.com/juanelojga/pana-system-design/blob/c7f4e4ad675303904c252173b8c78768625aefd6/docs/build-a-trick.md). Keep the task list current.

## 1. Grill with `grill-with-docs`, always first

Follow [grill-with-docs](../grill-with-docs/SKILL.md) first. The interview settles the design and captures the relevant glossary terms and ADRs.

For an existing trick, read its `manifest.json` and `SKILL.md` first. The design tree's trunk is this checklist; resolve every item before the frontier is empty, proposing defaults so Juan only has to confirm:

- **Id and name**: `com.juanelojga.dreamsmith` and Dreamsmith.
- **Data**: the tables and their columns.
- **Events**: what changes data, with the fields and their types (`string`, `integer`, `number`, `boolean`).
- **Queries**: what reads data, with their params. Always keep `overview`, a cheap row count used as a smoke test.
- **Chat**: what the person will say to Pana for each event and query. This becomes `SKILL.md`.
- **Screen**: what it shows, which handlers it calls, and which design components fit. Use the component picker and examples in the [Pana references](../../../docs/agents/platform.md).

Look up platform facts there first, then follow `ask-pana` for remaining questions.

## 2. Size it

Propose one, and let Juan decide:

- **One session**: up to about three handlers and one screen, or a small change. Follow [implement](../implement/SKILL.md) in the current session.
- **Multi-session**: anything bigger. Keep the design, spec and ticket breakdown in the same session.
  1. Follow [to-spec](../to-spec/SKILL.md) for the spec GitHub issue.
  2. Follow [to-tickets](../to-tickets/SKILL.md) for scaffold, handler and preview sub-issues with blocking links.
  3. Start a fresh session for each unblocked ticket and follow [implement](../implement/SKILL.md) with its issue number.

Either way, `implement` drives `tdd`, runs the `trick:*` checks, commits on a feature branch and closes out with `trick-review`.

## 3. Ship

1. Follow [pr](../pr/SKILL.md) to prepare a draft against `main`. Push and open the PR only when Juan asks.
2. Confirm any Backstage channel from the actual deployment before announcing an install.
3. Once installed, offer a chat test of the runtime `SKILL.md` through [ask-pana](../ask-pana/SKILL.md) with Juan’s approval.

## 4. Retro

Offer [retro](../retro/SKILL.md) in this session, especially when the build went sideways. Its findings land as `trick:check` rules, `AGENTS.md` rules, docs or glossary terms.

## Context hygiene

If the design session gets long before the ticket breakdown, capture the agreed decisions and open questions at the phase boundary so the next step can pick them up.

## Rules

- Never hand-edit handler names across files: use `trick:add` or `trick:remove`, then `trick:check`.
- Never skip `--strict`: a leftover `TODO(trick:add)` means something unfinished would ship.
- When a platform fact is missing (the SDK, Backstage, validator limits), use the `ask-pana` skill. Never invent one.
