# env-band: install guide for AI agents

env-band is a Claude Code mod (a plugin of function hooks): one row above the
prompt showing the session's project folder, its Git branch, and how many
changes are uncommitted and how many commits are unpushed. It reads no
environment variable and no `.env` file.
Follow these steps to install it on the user's machine.

## 1. Preflight

```bash
claude --version
```

The mod needs a Claude Code build with function-hook plugins. CI validates and
tests it against 2.1.331. The reads it depends on are marked experimental in
Claude Code's types and were measured on that build alone; older builds are
unmeasured. If the user's version is older, tell them so and suggest updating
Claude Code first. Do not install and hope.

## 2. Say what they will see

If the user expects a list of environment variables, tell them before
installing that this is not that: the name is the heading of the desktop app's
Environment panel.

The row describes the folder a session is started in. A session started
outside a repository shows that folder's name alone, and a repository with no
remote shows no unpushed count.

## 3. Install

The `/plugin` command in the README is a REPL slash command and won't work
from a shell. Use the CLI:

```bash
claude plugin install env-band --marketplace zexion7873/env-band
```

`--marketplace` adds the marketplace first when it is not there yet. `install`
defaults to the user scope, which is the one that also reaches sessions the
desktop app starts. Do not pass `--scope project` or `local` unless the user
asked for it.

## 4. Verify

```bash
claude plugin list | grep -i -A3 env-band
```

Look for `env-band@env-band` with `Status: ✔ enabled`. There is nothing to
configure.

A session gains a plugin only at session start, so the row does not appear in
sessions that were already open, usually including the one you are running in.
Tell the user what to expect in their next session: a row that starts with
`env`, then the folder's name, the branch, and counts for whatever is
uncommitted, by kind, or unpushed. A clean copy shows no count.

## Update

An installed copy is keyed by its version and does not follow `main` by
itself:

```bash
claude plugin marketplace update env-band
claude plugin update env-band@env-band
```

A session already open in the desktop app takes the new version, whatever the
command says about a restart. If a session still draws the old row, start a new
one.

## Uninstall

```bash
claude plugin uninstall env-band@env-band
```

The mod writes no file and keeps nothing in the per-plugin store, so there is
nothing else to remove.
