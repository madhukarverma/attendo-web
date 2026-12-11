---
name: status
description: Shows where Attendo Web stands, as progress bars per stage and per task group of the current stage, read from docs/stages/STATUS.md, plus the next action. Use when the Owner asks for progress, "where are we", "what's next", or at the start of a session.
allowed-tools: Bash(node:*), Read
---

# Status

The bars below come from `progress.mjs`, which parses `docs/stages/STATUS.md`. The same file
always gives the same output.

!`node "${CLAUDE_SKILL_DIR}/progress.mjs"`

## What to do

1. Show the output above to the Owner exactly as printed, inside a code block. Don't redraw the
   bars, round the numbers or add stages.
2. If the block above is empty or shows an error, run `node .claude/skills/status/progress.mjs`
   from the repository root with Bash and show that instead. If it still fails, the script prints
   `status: <reason>` and exits 1: STATUS.md has lost a section it needs (`## Stages`,
   `## Next action`). Say so and offer `/handoff` to repair the file. Don't guess the numbers.
3. After the block, add at most two plain sentences: what the next action means in practice, and
   anything in it that waits on the Owner. Name settings and variables only, never secret values
   (spec 20.1).
4. Don't change any file. This skill only reads.

## How the numbers are worked out

- A stage is complete when its State in the `## Stages` table starts with `Accepted` (or `Done`).
- A stage with a `## Stage N task groups` checklist fills by ticked boxes. Other stages show 0%
  until accepted.
- The task-group list shows the first stage that isn't accepted; `<- next` marks its first
  unticked box.
- The tests are in `progress.test.mjs` (`node --test .claude/skills/status/`), and run in CI.
