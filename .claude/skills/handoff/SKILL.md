---
name: handoff
description: Updates docs/stages/STATUS.md at the end of a task group or session, so the next session knows where things stand. Ticks finished task groups, sets each stage's state, rewrites the next action, Owner steps and open issues. Never writes secret values. Use when a task group's PR merges, when a stage is accepted, or when the Owner says "hand off", "wrap up" or "update status".
argument-hint: '[what finished, e.g. "TG4 merged as PR 9"]'
allowed-tools: Read, Edit, Bash(git log:*), Bash(git diff:*), Bash(git status:*), Bash(node .claude/skills/status/progress.mjs)
---

# Handoff

`docs/stages/STATUS.md` is the handoff note between sessions (CLAUDE.md, "Every session").
Keep it true, short and in the format `/status` parses.

## Steps

1. Read `docs/stages/STATUS.md`, the current stage plan (`docs/stages/stage-NN-plan.md`) and
   `$ARGUMENTS`. Check the facts with `git log --oneline -15` and `git status`. Write only what you
   can point to: a merged PR, a green check, the Owner's own words.
2. Edit STATUS.md:
   - `Last updated:` today's date, written like `10 Dec 2026`.
   - Task groups: tick `- [x]` only when the PR is merged with every check green and its proof is
     in the stage's evidence file. Never untick a box without saying why in "Open issues".
   - Stages table, State column, one of:
     - `Not started`;
     - `In progress: <short note>`, for example `In progress: plan approved 27 Nov 2026`;
     - `Accepted <date>`, only after the Owner accepts the stage's UAT in their own words (spec
       0.2, 15.1). Never accept a stage on your own.
   - `## Next action`: one to three sentences. The next task group or step, then anything that
     waits on the Owner.
   - `## Owner steps coming up`: one bullet per step, with the task group, the exact setting or
     variable name and where it goes. Drop steps the Owner has done.
   - `## Open issues`: add new ones with a link to the PR or issue; remove resolved ones.
   - When a new stage's plan is approved, add a `## Stage N task groups` checklist in the same
     shape: ``- [ ] TG1 `branch-name`: short title``.
3. Run `node .claude/skills/status/progress.mjs`. It must exit 0 and show the bars you expect; on
   `status: <reason>` fix the format. Then show `git diff docs/stages/STATUS.md` to the Owner.
4. Leave committing to the normal flow: the change goes in the task group's PR (spec 15.2), with a
   `docs(stageN)` scope when it's a commit of its own.

## Never

- Never write a secret value, token, password, connection string, key or personal data, even
  shortened or masked. Name the variable and where the Owner sets it (spec 20.1, 0.4 rule 1).
- Never rename or remove the `## Stages`, `## Stage N task groups`, `## Next action`,
  `## How things work now`, `## Owner steps coming up` or `## Open issues` headings, or the
  Stage, Name and State table columns: `/status` and CLAUDE.md name them, and the status CI test
  reads the real file.
- Never record a gate as passed without its evidence (0.4 rule 3).
- Don't copy the plan into STATUS.md. Link to it.
