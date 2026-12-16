# Contributing

Read [AGENTS.md](AGENTS.md) first: it lists what Claude Code answers to the
mod's reads, as measured, what the band must keep doing, and which test pins
each. The traps below are the ones that make a correct change look broken, or
a broken one look fine.

## Three things that will cost you an afternoon

**The row describes the folder the session was started in, and no other.**
Claude Code gives a status only for the session's own repository and its
worktrees, and a `cd` in the shell moves nothing the mod reads. To look at a
change, start the session inside a repository that has a remote: one with none
never shows an unpushed count.

**An edit is not live while the turn that made it is still running.** A
checkout loaded through `CLAUDE_CODE_PLUGIN_DIRS` reloads when that turn ends.
An installed copy follows no checkout: it changes only when a new version lands
on `main` and the plugin is updated, which a desktop session already open takes
up. A fix that tests green and is absent from the band is usually one of these
two.

**Two tests pass against broken code, and the type check may have nothing to
read.** A test's own `ui.render` hook is drawn as a row beside the mod's, so
finding its text proves nothing about what the mod kept beneath: ask the kit's
`keepsBeneath()`. The kit skips a hook that throws, so no test can pin the
`.catch` that keeps a failed read from failing a tool call. And `tsc -p plugin`
extends a folder that only Claude Code writes, which was absent after every
way this checkout has been loaded; AGENTS.md says how to check the types
without it.

## Working on it

```bash
claude --plugin-dir plugin               # run the checkout for one terminal session
claude plugin validate .
claude plugin validate --strict plugin
claude plugin test plugin
node tools/make-hero.mts                 # regenerate docs/band.svg; CI compares it byte for byte
```

A fresh clone runs all of it with no secrets and no install step beyond
Claude Code itself.

"Verified" means: the three checks pass, and **you watched the row in a
session started inside a repository with a remote, through an edit and a
commit**. A green test is one more kind of evidence, not a replacement for
looking.

## Pull requests

Do not open a pull request you could not explain line by line if asked. That
rule, and the two beside it, are in the
[Code of Conduct](CODE_OF_CONDUCT.md#send-work-you-understand).

Conventional Commits (`feat:` / `fix:` / `refactor:` / `docs:` / `chore:` /
`test:` / `perf:`), in English, saying WHY rather than WHAT. One logical change
per commit.

If your change alters behaviour, interfaces, or project state, the docs it makes
stale are part of the diff: the README's row example, its "What it reads and
writes" table and its limits; the list of what the band must keep doing in
AGENTS.md; and the "What this plugin does" section of SECURITY.md. A change to
how the mod is installed, updated or checked stales `llms-install.md`. A change
to the row's text or styles also stales `docs/band.svg`, which CI checks, and
`docs/social-card.png`, which nothing checks. A change to the description in
`plugin.json` stales the social card too, and the repository's About text.
