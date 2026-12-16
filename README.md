<div align="center">

# 🌿 env-band

[![CI: check](https://github.com/zexion7873/env-band/actions/workflows/check.yml/badge.svg)](https://github.com/zexion7873/env-band/actions/workflows/check.yml)

<img src="docs/band.svg" width="616" title="Drawn by the mod's own row builder from sample facts, not a screenshot." alt="The band's one row, drawn by the mod's own row builder from sample facts rather than a screenshot. A dimmed label, 'env', then the project folder 'payments-api', the branch 'fix/retry-timeout', '1 new', '2 modified' and '2 unpushed', with a dimmed dot between each.">

**Shows the session's project folder, its Git branch and how much is
uncommitted and unpushed, on one row above the Claude Code prompt, so you need
not open a panel to see where you are working.**

[![License: MIT](https://img.shields.io/github/license/zexion7873/env-band?style=flat)](LICENSE)
[![Network: none](https://img.shields.io/badge/network-none-brightgreen?style=flat)](#what-it-reads-and-writes)
[![Environment variables: none read](https://img.shields.io/badge/env%20vars-none%20read-brightgreen?style=flat)](#what-it-reads-and-writes)

No model calls. No network requests. No files written. No environment
variables read.

</div>

---

The desktop app keeps a session's folder, branch and local changes in a side
panel headed Environment. Close the panel and they are out of sight. env-band
puts them on a row above the prompt:

```
env    payments-api · fix/retry-timeout · 1 new · 2 modified · 2 unpushed
```

The name is that panel's heading and nothing else: the mod reads no
environment variable and no `.env` file.

- **The folder** is the project's name: the last part of the repository's main
  folder. A session in a linked worktree keeps the project's name and is told
  apart by its branch. Outside a repository the row is the session folder's
  name alone, as `env    notes`.
- **The branch** is the one checked out. With none checked out the row says
  `detached 61d0d63`, the revision's first seven characters.
- **`1 new · 2 modified`** counts what is uncommitted by kind, as Claude Code
  lists it: `conflicted`, `new`, `modified` and `deleted`, each shown only when
  there is one. A new file counts whether or not it is staged. A rename is one
  new and one deleted, and an untracked folder is one new, however many files
  it holds.
- **`2 unpushed`** counts the commits on `HEAD` that no branch of the remote
  holds. A repository with no remote shows no such count.
- **A clean copy shows no count:** `env    payments-api · main`.
- **`status unknown`**, dimmed, stands where the counts would when Claude Code
  would not give the repository's status. A row with no count means clean.
- **A card on hover** (desktop app): the full path of the folder, then the
  changed files under each count. A kind with more than six lists five and a
  `+2 more` to press, which lists up to thirty in the card, one kind at a time.
  A long path loses its start, not the file's name.

On a row too narrow for all of it, several kinds become one total, `3 changed`.
Then the folder is cut, then left out, before the branch loses a character.
The counts stay.

The row is read again when a turn of the main conversation starts, after each
tool call that could have changed the copy, and when a turn ends. Nothing runs
while the session is idle.

## Install

Needs a Claude Code build with function-hook plugins; tested against 2.1.331.

### Hand it to your agent

Paste this and walk away:

```text
Fetch and follow https://raw.githubusercontent.com/zexion7873/env-band/main/llms-install.md
```

It installs from the CLI and checks the install. The recipe is in
[llms-install.md](llms-install.md).

### Or type it yourself

At the prompt of a terminal session:

```
/plugin install env-band --marketplace zexion7873/env-band
```

From a shell:

```bash
claude plugin install env-band --marketplace zexion7873/env-band
```

In the desktop app, where `/plugin` does not run: click + next to the prompt
box, then Plugins, Add marketplace with `zexion7873/env-band`, then Add
plugin.

## What it reads and writes

| Hook | Reads | Changes |
| --- | --- | --- |
| `session.start`, and `classic.SessionStart` after `/clear`, `/resume` or a fork | the three reads below | the facts kept in the session's state |
| `turn.start` | only whether the turn is the main conversation's or a subagent's, not the prompt; for a main turn, the three reads below | those facts; the turn starts as it would |
| `tool.call` (every tool) | of the call, only whether it was refused and whether the tool held it read-only, after it ran; when it was neither, the three reads below | those facts; the call and its result pass through untouched |
| `turn.complete` | the three reads below | those facts; the turn ends as it would |
| `ui.render` (`AbovePrompt`) | those facts, the kind expanded, the band's width and whether a survey is on screen | draws the row and, outside a terminal, its card, with whatever is beneath it kept above; a press in the card changes which kind is expanded |

The three reads are Claude Code's own answers, asked through its plugin API:

1. the folder the session was started in;
2. which repository holds that folder: its root, its main copy's root, its
   branch, its revision, and whether it has a remote;
3. that repository's status: the list of uncommitted entries, of which the mod
   keeps how many there are of each kind and the paths of the first thirty,
   and the count of commits no remote branch holds.

To answer the third, Claude Code runs `git status` in the repository. The mod
starts no process of its own, but its read costs that one.

The mod keeps two values: the folder's name and path, the branch, the counts,
those file paths and whether the status was unknown; and which kind the card
has expanded. It opens none of the files. Both live in the session's state,
which ends with the session. Nothing is written to disk or to the per-plugin
store.

## Limits

- **`unpushed` is not "ahead of the upstream".** It counts commits that no
  branch of the remote holds. A commit you pushed to another branch is not
  counted on this one, even while Git calls this branch ahead.
- **No count of commits to pull.** A branch behind its upstream looks the
  same as one level with it.
- **The kinds count entries, not files.** An untracked folder is one new, and a
  rename reads as one new and one deleted.
- **The row follows the folder the session was started in.** A `cd` in the
  shell does not move it. Claude Code gives a status only for the session's
  own repository and its worktrees.
- **What happens outside the session shows late.** A commit or push made in
  another terminal appears when the next turn starts. No timer reads an idle
  session.
- **Each read waits on Git.** A tool call that could have changed the copy
  returns after one status read: 51 to 113 ms, most near 57, on a repository
  of five files. A large repository has not been measured.
- **The card shows the last reading.** Pointing at the row reads nothing.
- **Git only.** The reads would carry another system's answers if another
  plugin taught Claude Code one. None has been tried.
- **Not staged, so unknown:** a commit pushed from inside a worktree that
  Claude Code made.
- **The reads are experimental.** Claude Code marks them so in its types, and
  they were measured on 2.1.331, a merge in conflict on 2.1.337.
- **Width is counted in terminal cells.** A CJK character counts as two. Under
  a proportional font the count is an estimate.
- **Watched once, in the desktop app.** In the terminal the row is covered by
  the tests and has not been watched in a real session.

## License

MIT
