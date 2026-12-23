# Working on env-band

A Claude Code mod: a plugin of function hooks, one module
(`plugin/hooks/register.tsx`) plus the plain module it imports, the reader and
row builder (`plugin/hooks/rows.ts`). No package manager, no dependencies. It
draws one row above the prompt: the project folder, its branch, and how many
changes are uncommitted and how many commits are unpushed. This file covers
the traps.

The name is the desktop app's panel heading, Environment. The mod reads no
environment variable and no `.env` file, and every description of it has to
say so in words that cannot be read the other way.

## `plugin/` is what ships

`plugin/` is the plugin; everything else in the repository stays out of an
install. `.claude-plugin/marketplace.json` at the root names it as the one
plugin of a marketplace that is this repository.

The version line in `plugin/.claude-plugin/plugin.json` landing on `main` is
the publish: an installed copy is keyed by its version.

The description is written in three places that must say the same thing:
`plugin.json`, the marketplace manifest and the repository's About text. It
reads `<tagline>: <accent>. <promise>`, and `tools/make-social-card.mts`
splits it on those two marks.

## The pictures are generated

`docs/band.svg` is drawn by `tools/make-hero.mts` from the mod's own `envRow`
and sample facts, and CI fails when the committed file differs from what the
code draws. `docs/social-card.png` and `plugin/.claude-plugin/icon.png` come
from the two other generators, each with its command on its first line; they
need `rsvg-convert`, and nothing checks them. The social card reaches GitHub
only by hand, at Settings, General, Social preview.

## What the mod asks of the engine

Three reads and its own state, nothing else: `$.session.root()`,
`$.vcs.detect()`, `$.vcs.status()`, and two `$.state` values. No network
request, no model call, no file written, no environment variable read, and no
`$.process` call of its own.

The engine runs Git to answer `$.vcs.status`: each call raises a `process.run`
of `git status` and `fs.list` events, which a `*` hook hears (measured on
2.1.331), and by the types a managed rule that refuses the mod that run turns
the answer into `{ unknown }`. So "runs no process" is true of the mod's own
calls and false of what its one read costs; say it that way.

## What the engine answers

Measured in headless sessions of 2.1.331 on a scratch repository, by a probe
mod logging each answer. `detect` took 1 to 4 ms and `status` 51 to 113 ms,
most near 57, on a repository of five files.

- `$.vcs.detect({ path })` takes a folder or a file, absolute or `.`, and
  answers null outside a repository.
- `$.vcs.status({ path })` rejects a relative path (`path absolute`), and
  answers `{ unknown }` for a folder that is not in the session's own
  repository or one of its worktrees.
- `changes` is one entry for each line `git status --short` prints, but a
  rename is two (`deleted` and `added`). An untracked folder is one entry
  however many files it holds. A staged new file is `added`, an unstaged edit
  `modified`, a file a merge left in conflict `conflict` (2.1.337).
- `unpublished` is the commits on `HEAD` that no remote-tracking branch holds,
  whichever branch is the upstream. It is the commits ahead of the upstream
  only while no other remote branch holds them: `main` one commit ahead of
  `origin/main` answered 0 once `origin/topic` held that commit. On a new
  branch with no upstream it is the commits past what the remote has, and it
  stays that on a detached `HEAD`.
  **In a repository with no remote it is every commit**: 1, 2, 3 as
  the history grew. In one with no commit at all it is 0, with `revision` null
  and `branch` the unborn branch's name.
- `detect().remote` is null with no remote, and so is `defaultBranch`.
- A detached `HEAD` answers `branch: null` and keeps its `revision`.
- In a linked worktree `root` is the worktree's folder and `mainRoot` the main
  copy's. `$.session.repo().root` is the main copy's either way. For a worktree
  of a bare repository `mainRoot` is the bare folder itself (`proj/.bare`).
- `EnterWorktree` moves `$.session.root()` at once: a `tool.call` hook reads
  the worktree's folder there after `next(e)`, while `$.session.cwd()` still
  names the old folder until the next call.
- A shell `cd` moves `$.session.cwd()` and leaves `$.session.root()`.
- The main copy lists the engine's `.claude/` folder as one untracked change
  once a worktree was made under it.

Not staged, so unknown: a branch behind its upstream, a commit pushed
from inside a worktree the engine made (the types say such a copy counts from
where it began, not from its remote), a repository of real size, and any
system but Git.

## What the band must keep doing

Each is pinned by a test in `plugin/tests/band.test.ts`, except where a line
says otherwise.

- **Read the session's root, not its cwd.** A shell `cd` into another folder
  would otherwise rename the row, and the engine gives status only for the
  session's own repository.
- **Name the project, not the worktree.** The folder is the last part of
  `mainRoot`, so a session in a linked worktree keeps the project's name and
  is told apart by its branch. A `mainRoot` that ends in `.bare` or `.git` is
  a bare repository inside the project's folder, and that folder is the name:
  without this every project laid out that way reads `.bare`.
- **Show the folder alone outside a repository,** and ask for no status there.
- **Show no count on a clean copy.** `0 modified` is noise on a row that is
  always there.
- **Leave out the unpushed count where there is no remote.** The engine counts
  every commit there, a number that only grows and that no push can clear.
- **Say when the status could not be read.** `status unknown`, dim: a row with
  no count reads as a clean copy.
- **Name a detached `HEAD` by its short revision,** `detached 61d0d63`.
- **Count the changes by kind, as the engine lists them.** `1 new · 2 modified`
  is entries, not files: an untracked folder is one new, a rename one new and
  one deleted. `untracked` and `added` are both `new`. Conflicts come first,
  and a kind with none is left out.
- **Give several kinds as one total before a name loses a cell.** `3 changed`
  stands only where the kinds do not fit beside the whole folder and branch. A
  lone kind stays as it is: the total would say less in about the same width.
- **Keep the card's facts to what the three reads already answer.** The folder's
  path and the changed files come with them. Commit titles and line counts do
  not: each needs a Git run of the mod's own. Nor is the home folder written
  `~`: the engine does not say where it is, and the variable is not read.
- **Keep thirty paths of a kind in the state, not the list.** A copy may hold
  thousands; the count carries the rest.
- **Make the rest of a list a press, and expand one kind at a time.** The
  desktop scrolls no part of a card, so `+N more` shows up to thirty in place and
  `show less` puts them away; four kinds at once would outgrow the window. A
  press reads nothing.
- **Hold a card line to 44 cells.** The desktop's card is 360px; a line of 50
  was seen to wrap.
- **Cut a path in the card at its start.** Its end names the file.
- **Let the card be read by its names.** The folders before a name are dim, the
  name is not, and the project's folder is semibold. Each kind's count opens
  with a colored square; the word beside it carries the meaning, since deleted
  and conflicted are both red.
- **Keep room around the card's button.** The desktop draws it taller than a
  line and insets its label: stacked as a plain line, its focus ring was seen to
  cover the file above. No test.
- **Draw one card, outside a terminal, and key no Box inside it.** The desktop
  makes a card of an absolute Box with `display="none"` and a hover of
  `display: 'flex'` under a keyed Box, and numbers those keyed Boxes by their
  place: one inside the card that comes and goes makes a redraw reopen another
  card.
- **Draw nothing before the first reading.** The stored facts start null.
- **Keep what is beneath its row.** The `AbovePrompt` hook awaits `next(e)` and
  returns it above its own line. Each mod's row is asked for alone (2.1.331),
  so beneath is the engine's node and anything another mod wrapped this row
  in, not the other mods' rows. The test asks the kit's `keepsBeneath()`: a
  test that looks for a second hook's text passes with `next(e)` dropped.
- **Step aside for a survey.** `e.props.hasSurvey` returns `below` untouched.
- **Come back after `/clear`, `/resume` and a fork.** No `session.start`
  follows them and `/clear` empties the session's state, so
  `classic.SessionStart` reads again for those three sources, and for no
  other.
- **Read again when the copy may have changed.** At a main turn's start (a
  subagent's is skipped), after every tool call that was not refused and that
  the tool did not hold read-only, and at each turn's end.
- **Run no timer.** A status read runs Git over the whole copy; an idle
  session reads nothing. The cost: a commit or push made outside the session
  shows only when the next turn starts. The tests hear `$.clock.every` and
  `$.clock.after`; a bare `setInterval` has no test.
- **Write only the newest read.** Calls made side by side each start a read,
  and an earlier one can answer last with what the copy held before.
- **Never fail what it watches.** Every hook returns the result of `next(e)`
  whatever its own read does: `refresh` ends in `.catch`. The test shows a
  failing read leaving the call's result and the row as they were, but it
  passes without the catch too: the kit skips a hook that throws.
- **Keep the row to one line.** One `Text` with `wrap="truncate-end"`; sibling
  Texts wrap into columns once the line overflows.
- **Count width in cells, not characters.** A CJK character takes two; a cut
  by `length` overflows `e.props.bodyColumns`.
- **Hand back no row wider than its width.** The builder ends in `fit`.
- **Give up the folder before the branch, and neither count.** The folder is
  cut to no fewer than eight cells, then left out; only then is the branch
  cut. The window already names the project.
- **Draw a branch on one line.** Another system's `vcs.detect` hook may answer
  one over several.
- **Draw a name as it is.** The spaces inside a folder, a branch or a file's
  name stay as they are; only a line break or a tab becomes a space. Any other
  control character is drawn as `?`, and so are the two marks the engine keeps
  for images (U+10EEEE, and U+2800 before a combining mark): it refuses a tree
  whose text holds one, and the whole row would go. A backslash parts folders only where
  the copy's path starts with no slash, which is Windows; in a macOS or Linux
  name it is a letter like any other.
- **Give the label seven cells, dim, in the mono face.** The same width as the
  `plan`, `agents` and `tasks` labels of activity-band, so the rows of both
  mods start in one column under the app's proportional face.
- **Use words, not marks.** `2 modified`, `2 unpushed`: a glyph the app's font
  lacks is borrowed from another at another size.
- **Change the shape tag with `EnvFacts`.** State outlives a reload, and facts
  stored under the old type would be drawn with fields missing. No test.

The order of the rows above the prompt is not this mod's to set.

Not built, and not on the app's panel: a mark for a worktree, a warning on the
default branch with changes, a warning when the shell has left the root.

## What has been watched

A headless session of 2.1.331 carrying the checkout beside a probe wrote the
expected facts at each step: the start, an edit, a new file, a commit, a new
branch, a detached `HEAD`, the way back, a linked worktree, a folder outside
any repository, and a repository with no commit.

The row has been watched once in the desktop app, on a scratch repository with
a local remote, through eight steps: a clean copy, one change, two, a commit,
a new branch, that branch pushed, a detached `HEAD`, a branch named in wide
characters, and back to `main`. The report was one sentence for the whole
walk, that all of it looked right, against a list that also asked about the
label's alignment with another band's, the dim separators and the cut at a
narrow width. So that walk confirms none of those three by itself, and its last
step was listed as `1 unpushed` where the engine answers 0 (the commit was
on `origin/topic` by then): what that step showed is not known.

That walk was on the row that gave one total. A desktop screenshot of the kinds,
with this checkout loaded and at full width, shows `1 new · 11 modified` on one
row, the separators dimmer than the words, and the facts starting in the column
where another screenshot has the `plan` row's. The cut at a narrow width has not
been seen in the desktop app.

In a terminal (2.1.337, tmux, this checkout with one new file and seven edits)
the row read `1 new · 7 modified`, then `8 changed` as the window narrowed,
then lost the folder.

The hover card has been watched in the desktop app: the path, two counts and
their files, a long name on one line at 44 cells, a press on `+2 more` that
left the card open, `show less`, and the card gone once the pointer left. A
screenshot on sample facts shows all four kinds with their squares and dim
folders. Not watched there: a kind past thirty, and a card taller than the room
above the row. The test kit checks the tree a hook returns, never
a surface's paint.

## `rows.ts` stays plain

It may not import a `claude-code` value; a type import is erased and is fine.
`toFacts` turns the engine's three answers into what the row says and `envRow`
lays that out, so both are tested as plain functions with literal answers.

## Changes reach a session from the checkout

`claude --plugin-dir plugin` for one session, or the `plugin` directory's path
in `CLAUDE_CODE_PLUGIN_DIRS` for every session, loads it as `env-band@inline`.
A mod loaded this way hot-reloads when the turn that changed a module ends,
not while it runs.

An installed copy changes only by a new version. `claude plugin update`, run
inside an open desktop session, put 0.4.0 into that session although the command
asks for a restart (seen once). A terminal session has not been tried.

## Commands

```bash
claude plugin validate .                 # the marketplace manifest; it does not descend into plugin/
claude plugin validate --strict plugin   # the plugin and every engine call it makes; warnings fail
claude plugin test plugin                # plugin/**/*.test.ts in the engine's harness
node tools/make-hero.mts                 # regenerate docs/band.svg after a change to the row
(cd plugin && tsc -p .)                  # only once plugin/.claude-plugin/types/ exists
```

`plugin/.claude-plugin/types/` is the engine's to write and is gitignored;
`plugin/tsconfig.json` extends it. On 2.1.331 it was not there after headless
`--plugin-dir` runs, nor after a desktop session that loaded the checkout from
`CLAUDE_CODE_PLUGIN_DIRS`; what makes the engine write it is not known. Until
it exists, type-check from a `tsconfig.json` kept outside the repository: the
compiler options that the header of the build's `claude-code.d.ts` lists, and
an `include` of that file with `plugin/hooks`, `plugin/types` and
`plugin/tests`. The plugin-authoring skill names the file's path.

`noEmit` stays in `plugin/tsconfig.json` itself: with the extended file
missing, `tsc` otherwise writes a `.js` beside every source, and a `rows.js`
beside `rows.ts` is a second module of the same name.

CI runs the two validations, the tests and the hero comparison on one pinned
Claude Code build. The pin in `.github/workflows/check.yml`, the README's
install section and `llms-install.md` name the same version.

Three traps in the checks:

- `$.vcs` is marked experimental in the engine's types and was measured on
  2.1.331, a conflict on 2.1.337; check `claude --version` before trusting a
  result from another build.
- In a session with many MCP connectors the typed `$.tool.call` union becomes
  too deep for `tsc` (TS2589) where a test calls a tool. The test's `call()`
  helper casts for that reason; do not unwrap it.
- A test's own `ui.render` hook is drawn as a row of its own beside the mod's,
  so finding its text proves nothing about `next(e)`.
