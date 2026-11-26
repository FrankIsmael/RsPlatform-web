# ghosty-dev lite (paused; for when it's resumed)

Keeps tasks as issues, acceptance criteria and closing with evidence. Drops what cost Actions minutes and tokens. It needs no CLI changes and none of the deleted workflows. The full flow is preserved in the tag `ghosty-dev-full-2026-11-26` (see `docs/ghosty-dev-restore/`).

| Step | Full | Lite |
|---|---|---|
| Create and pick tasks | `add`, `ready` | Same (no Actions) |
| Claim | worktree and branch per issue | `claim <n> --no-worktree`, work on `dev`, one task at a time |
| Checks | CI on each PR push | Local hooks (`.githooks/`) |
| Review | Required, new one per commit, up to 3 rounds | Off by default; one round of `/code-review low` for risky changes |
| Evidence | Posted on the PR flow | `evidence <n> --file …`: only the commands and summary lines |
| Close | `Closes #n` on merge | `ghosty-dev close <n>`, which refuses without valid evidence |
| Waiting, unblocking | `wait`, unblock workflow | Not needed: `ready` and `claim` check whether blockers are still open |
| Enforcement | Required GitHub check | None on GitHub; `close` checks the evidence |

- **Risky changes** (get the one review): auth and roles, requirement privacy, the confirmation token, lead origin, source visibility, the residential filter, and Prisma migrations. Fix the findings and rerun the hooks; no second round unless asked.
- **Evidence format:** the same sections. In «CI», write `✅ passed: local pre-push at <sha>`, only after it really passed. The CLI checks the wording, not that a run happened.
- **Don't** put `Closes #n` in commits or the release PR: merging would close the issue without the evidence check.
- **Don't** run `ghosty-dev init`: it reinstalls the workflow files and its full AGENTS.md section.
- **When resuming:** replace `.claude/skills/ghosty-dev/SKILL.md` with a short version of this table and update the Workflow section of `AGENTS.md`. Blocked labels on issues may be stale without the unblock workflow.
- **Trade-off:** no independent review on most changes and no GitHub block on merging.
