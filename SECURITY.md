# Security Policy

## Reporting a vulnerability

**Do not open a public issue.** This repository is what people install the mod
from, so a flaw described in public is one every install has until it updates.

Use [GitHub's private vulnerability reporting](https://github.com/zexion7873/env-band/security/advisories/new).

This is a one-person project. You will get a first response within a few days,
not within hours. A fix ships as a new version on `main`; an install picks it
up with `claude plugin update`.

## Supported versions

Only the latest version on `main`. There are no maintenance branches.

## What this plugin does

Worth knowing before you decide whether something is in scope.

- It reads no environment variable and no `.env` file. The name is the heading
  of the desktop app's Environment panel, whose three facts it shows.
- It asks Claude Code, through the plugin API, for the folder the session was
  started in.
- It asks Claude Code which repository holds that folder, and uses the
  answer's root, main copy's root, branch and revision. The answer carries the
  remote's address; the mod uses only whether there is one.
- It asks Claude Code for that repository's status: the list of uncommitted
  entries, of which it keeps how many there are of each kind and the paths of
  the first thirty, and the count of commits no remote branch holds. It opens
  none of those files. To answer, Claude Code runs `git status` in the
  repository. The mod starts no process of its own.
- It hears each turn start, of which it uses only whether the turn is the main
  conversation's or a subagent's. It does not read the prompt.
- It is handed every tool call and its result, of which it uses only whether
  the call was refused and whether the tool held it read-only. It keeps
  nothing of a call's arguments or its output.
- It keeps the folder's name and path, the branch, the counts, those file
  paths and whether the status was unknown in the session's state, with
  which kind the card has expanded, and draws them as text above the prompt.
  The paths are drawn only in the card the row shows on hover, outside a
  terminal: a screenshot or a shared screen with the card open shows them.
- It writes no file and nothing to the per-plugin store.
- It makes no network request and no model call.
- The session starts, turns and tool calls it watches pass through with their
  arguments and results untouched.

### In scope

- The mod reading an environment variable, a `.env` file, or the contents of
  any file in the repository.
- The mod changing, delaying beyond its one status read, or blocking a tool
  call, a turn's start or a turn's end it watches.
- Anything it read leaving the machine or being written to disk.
- A folder or branch name that makes the band draw something other than that
  name on its one line.

### Out of scope

- A misleading folder or branch name. The mod shows the name as it is, with a
  line break or tab as a space, and any other control character or a mark the
  engine keeps for images as `?`.
- The row going quiet or wrong because Claude Code changed the reads the mod
  depends on, which its types mark experimental. That is a compatibility bug:
  open a normal issue.
- The time one `git status` takes in a large repository. That is a
  performance bug: open a normal issue.
- Anything that needs an attacker who already controls the machine, the Claude
  Code session, or this repository.
