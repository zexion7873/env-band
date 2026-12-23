<div align="center">

# 🌿 env-band

[![CI: check](https://github.com/zexion7873/env-band/actions/workflows/check.yml/badge.svg)](https://github.com/zexion7873/env-band/actions/workflows/check.yml)

<img src="docs/band.svg" width="616" title="Drawn by the mod's own row builder from sample facts, not a screenshot." alt="The band's one row, drawn by the mod's own row builder from sample facts rather than a screenshot. A dimmed label, 'env', then the project folder 'payments-api', the branch 'fix/retry-timeout', '1 new', '2 modified' and '2 unpushed', with a dimmed dot between each.">

**Shows the session's project folder, its Git branch and how much is
uncommitted and unpushed, on one row above the Claude Code prompt, so you need
not open a panel to see where you are working.**

[![License: MIT](https://img.shields.io/github/license/zexion7873/env-band?style=flat)](LICENSE)
[![Surface: desktop | terminal](https://img.shields.io/badge/surface-desktop%20%7C%20terminal-lightgrey?style=flat)](#-what-it-shows)
[![Network: none](https://img.shields.io/badge/network-none-brightgreen?style=flat)](#-what-it-reads-and-writes)
[![Environment variables: none read](https://img.shields.io/badge/env%20vars-none%20read-brightgreen?style=flat)](#-what-it-reads-and-writes)

No model calls. No network requests. No files written. No environment
variables read.

</div>

---

## 🚀 Install

### 🤖 Hand it to your agent

Paste this and walk away:

```text
Fetch and follow https://raw.githubusercontent.com/zexion7873/env-band/main/llms-install.md
```

It installs from the CLI and checks the install. The recipe is in
[llms-install.md](llms-install.md).

### 🧑 Or type it yourself

At the prompt of a terminal session:

```text
/plugin install env-band --marketplace zexion7873/env-band
```

From a shell:

```bash
claude plugin install env-band --marketplace zexion7873/env-band
```

In the desktop app, where `/plugin` does not run: click + next to the prompt
box, then Plugins, Add marketplace with `zexion7873/env-band`, then Add
plugin.

> [!IMPORTANT]
> **Requirements:** a Claude Code build with function-hook plugins (mods). CI
> validates and tests against Claude Code 2.1.331; older builds are unmeasured.

---

## 📊 What it shows

The desktop app keeps a session's folder, branch and local changes in a side
panel headed Environment. Close the panel and they are out of sight. env-band
puts them on a row above the prompt:

```text
env    payments-api · fix/retry-timeout · 1 new · 2 modified · 2 unpushed
```

|   | Part | Meaning |
|:-:|------|---------|
| 📁 | **The folder** | The project's name: the last part of the repository's main folder. A session in a linked worktree keeps the project's name and is told apart by its branch. Where the main folder is a bare repository kept as `.bare` or `.git`, the name is the folder around it. Outside a repository the row is the session folder's name alone, as `env    notes`. |
| 🌿 | **The branch** | The one checked out. With none checked out the row says `detached 61d0d63`, the revision's first seven characters. |
| 📝 | **`1 new · 2 modified`** | What is uncommitted, by kind: `conflicted`, `new`, `modified` and `deleted`, each shown only when there is one. A new file counts whether or not it is staged. |
| 📤 | **`2 unpushed`** | The commits on `HEAD` that no branch of the remote holds. A repository with no remote shows no such count. |
| ✨ | **No count** | A clean copy: `env    payments-api · main`. |
| ❓ | **`status unknown`** | Dimmed, where the counts would stand: Claude Code would not give the repository's status. |

> [!NOTE]
> The name is the panel's heading and nothing else. The mod reads no
> environment variable and no `.env` file.

### 🔎 Point at the row

In the desktop app a card opens over the row, with the folder's full path and
the changed files under each count:

```text
/work/payments-api
■ 1 new
  docs/retries.md
■ 7 modified
  README.md
  src/client.ts
  src/queue.ts
  src/retry.ts
  src/timeout.ts
  +2 more
```

The square is green for new, amber for modified and red for deleted or
conflicted, and the folders before a name are dim.

A kind with more than six files lists five. Press `+2 more` to list up to
thirty in the card, and `show less` to put them away; one kind is expanded at a
time. A long path loses its start, not the file's name. A terminal draws the
row and no card.

### 📐 When the row is narrow

Several kinds become one total, `3 changed`. Then the folder is cut, then left
out, before the branch loses a character. The counts stay.

### 🎯 Use cases

- **Know which session this is.** With several sessions open on several
  branches, the row names the project and the branch before you type.
- **Catch what was left behind.** After Claude says it is done, `3 modified` or
  `1 unpushed` says the work is not committed or not pushed yet.
- **See what a turn touched.** Point at the row to read the changed files by
  name, with no panel to open and no `git status` to ask for.

---

## 🔧 How it works

```mermaid
flowchart LR
    Start["session start<br/>/clear, /resume, fork"]
    Turn["a main turn<br/>starts or ends"]
    Tool["a tool call, unless<br/>refused or read-only"]
    Read["three reads<br/>folder, repository, status"]
    State[("facts<br/>session state")]
    Desk["🖥️ desktop<br/>row and card"]
    Term["⌨️ terminal<br/>row"]

    Start --> Read
    Turn --> Read
    Tool --> Read
    Read --> State
    State --> Desk
    State --> Term
```

There is no timer: nothing runs while the session is idle. The row steps aside
while Claude Code shows a survey above the prompt, and keeps whatever other
plugins drew beneath it.

### 🔒 What it reads and writes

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

---

## 🚧 Limits

- **`unpushed` is not "ahead of the upstream".** It counts commits that no
  branch of the remote holds. A commit you pushed to another branch is not
  counted on this one, even while Git calls this branch ahead.
- **No count of commits to pull.** A branch behind its upstream looks the
  same as one level with it.
- **The kinds count entries, not files.** An untracked folder is one new,
  however many files it holds, and a rename reads as one new and one deleted.
- **The row follows the folder the session was started in.** A `cd` in the
  shell does not move it. Claude Code gives a status only for the session's
  own repository and its worktrees.
- **What happens outside the session shows late.** A commit or push made in
  another terminal appears when the next turn starts. No timer reads an idle
  session, and pointing at the row reads nothing.
- **Each read waits on Git.** A tool call that could have changed the copy
  returns after one status read: 51 to 113 ms, most near 57, on a repository
  of five files. A large repository has not been measured.
- **Git only.** The reads would carry another system's answers if another
  plugin taught Claude Code one. None has been tried.
- **Not staged, so unknown:** a commit pushed from inside a worktree that
  Claude Code made.
- **The reads are experimental.** Claude Code marks them so in its types, and
  they were measured on 2.1.331, a merge in conflict on 2.1.337.
- **A branch whose name is not plain ASCII is not shown.** Claude Code 2.1.353
  answers no branch and no revision for one (`修正/資料`, `fix/é`), so the row
  is the folder and the counts alone. Seen on 2.1.337 as well.
- **Width is counted in terminal cells.** A CJK character or a wide emoji
  counts as two, by Unicode's East Asian Width. The emoji selector is counted
  as a cell of its own: a sign that is wide only with one after it (`❤️`)
  counts as two, and an emoji that is wide without it (`🛠️`) as three, a cell
  more than it takes, so the row is cut a cell early. So is every other mark
  that joins the sign before it: an accent written as its own code point
  (`e` + U+0301 counts two), a skin tone (`👍🏽` counts four), a joiner. A name
  written with those is counted wider than it is drawn. Under a proportional
  font the count is an estimate.
- **Watched by eye on macOS only.** The row has been watched in the desktop app
  and in a terminal, the card in the desktop app. A list past thirty files, and
  a card taller than the room above the row, have not been.

---

## 🩺 Troubleshooting

| Symptom | Check |
|---|---|
| No row at all | `claude plugin list` should show `env-band@env-band` as enabled. A session picks up plugins only when it starts, so open a new one after installing. |
| Row missing for a moment | It steps aside while Claude Code shows a survey above the prompt, and draws nothing until its first reading. |
| No `unpushed` count | The repository has no remote, or every commit is already on some branch of it. |
| A count is out of date | Something changed outside the session. The row reads again when the next turn starts. |
| `status unknown` | Claude Code would not give this folder's status. Run `git status` there; if that works, [open a bug](https://github.com/zexion7873/env-band/issues/new?template=bug.yml). |
| The old row after an update | An installed copy is keyed by its version: run `claude plugin marketplace update env-band`, then `claude plugin update env-band@env-band`. A session already open in the desktop app takes the new version; if one still draws the old row, start a new session. |

---

## 🧹 Uninstall

```bash
claude plugin uninstall env-band@env-band
```

The mod writes nothing to disk of its own, so there is nothing else to clean up.

---

## 🔨 Develop

```bash
claude plugin validate --strict plugin
claude plugin test plugin
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the dev loop and the traps worth knowing
first; [AGENTS.md](AGENTS.md) has the rest.

---

## 📄 License

[MIT](LICENSE). An unofficial community project, not affiliated with, endorsed
by, or sponsored by Anthropic.
