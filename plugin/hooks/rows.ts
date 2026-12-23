import type { TextProps, VcsChange, VcsStatusResult, VcsWorkingCopy } from 'claude-code'

import type { ChangeKind, EnvFacts } from '../types'

// A folder cut shorter than this names nothing, so it is left out instead.
const MIN_NAME = 8
export const SEP = ' · '
// The desktop caps a hover card at 360px: a line of 50 cells was seen to wrap there, and wide letters take more than their cell.
const CARD_COLS = 44
export const CARD_INDENT = 2
// The lines a kind takes under its count in the card, and the files it lists once expanded: the desktop does not scroll a card.
const LISTED = 6
const EXPANDED = 30
const DIM: TextProps = { dimColor: true }
// One width with the sibling bands' labels, in the mono face, so every row starts in one column under a proportional face too.
const LABEL = 7
const named = (name: string): Span => [name.padEnd(LABEL), { dimColor: true, mono: true }]

export type Span = [text: string, style?: TextProps]

// Whether a new file was staged yet is not news to the row.
const KIND: Record<VcsChange['state'], ChangeKind> = {
  conflict: 'conflicted',
  untracked: 'new',
  added: 'new',
  modified: 'modified',
  deleted: 'deleted',
}
// The order they are drawn in.
const KINDS: readonly ChangeKind[] = ['conflicted', 'new', 'modified', 'deleted']

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹯＀-｠￠-￦\u{1f300}-\u{1faff}]/u
// The rest of what Unicode's East Asian Width calls wide: the wide signs among the narrow ones, and the planes past the first.
const WIDE_SIGNS =
  /[\u231a\u231b\u2329\u232a\u23e9-\u23ec\u23f0\u23f3\u25fd\u25fe\u2614\u2615\u2648-\u2653\u267f\u2693\u26a1\u26aa\u26ab\u26bd\u26be\u26c4\u26c5\u26ce\u26d4\u26ea\u26f2\u26f3\u26f5\u26fa\u26fd\u2705\u270a\u270b\u2728\u274c\u274e\u2753-\u2755\u2757\u2795-\u2797\u27b0\u27bf\u2b1b\u2b1c\u2b50\u2b55\ua960-\ua97c\ufe10-\ufe19\u{16fe0}-\u{18d08}\u{1b000}-\u{1b2fb}\u{1f004}\u{1f0cf}\u{1f18e}\u{1f191}-\u{1f19a}\u{1f200}-\u{1f265}\u{20000}-\u{3fffd}]/u
const width = (ch: string) => (WIDE.test(ch) || WIDE_SIGNS.test(ch) ? 2 : 1)
export const cells = (s: string) => [...s].reduce((n, ch) => n + width(ch), 0)

// Cuts to `max` cells with the ellipsis counted: a CJK character takes two, so cutting by length overflows the row.
export const clip = (s: string, max: number) => {
  if (cells(s) <= max) return s
  let out = ''
  let n = 0
  for (const ch of s) {
    if (n + width(ch) > max - 1) break
    out += ch
    n += width(ch)
  }
  return `${out.trimEnd()}…`
}

const reversed = (s: string) => [...s].reverse().join('')
// A path is cut at its start: its end names the file.
const clipStart = (s: string, max: number) => reversed(clip(reversed(s), max))

// The layout below gives way in order of worth; this holds the row to `cols` where even the least of it is too wide.
const fit = (row: Span[], cols: number): Span[] => {
  const out: Span[] = []
  let left = cols
  for (const span of row) {
    if (left < 1) break
    const cut = clip(span[0], left)
    if (cut !== span[0]) {
      out.push([cut, span[1]])
      break
    }
    out.push(span)
    left -= cells(cut)
  }
  return out
}

// A line break or tab becomes one space (another system's `vcs.detect` may answer a branch over several lines); other spaces are the name's.
// Any other control character, and the two marks the engine keeps for images, are drawn as `?`: it refuses a tree that holds one, and the whole row goes.
const oneLine = (s: string) =>
  s
    .replace(/\s*[\n\r\t\v\f\u2028\u2029]\s*/g, ' ')
    .replace(/\p{Cc}|\u{10eeee}|\u2800(?=\p{M})/gu, '?')
    .trim()

// A backslash parts folders on Windows, whose paths start with no slash; anywhere else it is part of a name.
const isPosix = (path: string) => path.startsWith('/')
const parts = (path: string) => path.split(isPosix(path) ? /\/+/ : /[\\/]+/).filter(part => part !== '')
const base = (path: string) => oneLine(parts(path).pop() ?? path)
// A bare repository kept as `.bare` or `.git` inside the project's folder names nothing: the folder around it does.
const project = (path: string) => {
  const [holder, last] = parts(path).slice(-2)
  return last === '.bare' || last === '.git' ? oneLine(holder!) : base(path)
}

export const toFacts = (root: string, copy: VcsWorkingCopy | null, status: VcsStatusResult | null): EnvFacts => {
  if (copy === null || status === null) return { folder: base(root), path: root }
  // A linked worktree's own folder is named after the worktree; the main copy's is the project.
  const facts: EnvFacts = { folder: project(copy.mainRoot ?? copy.root), path: copy.root }
  if (copy.branch !== null) facts.branch = oneLine(copy.branch)
  else if (copy.revision !== null) facts.branch = `detached ${oneLine(copy.revision).slice(0, 7)}`
  if (status.unknown !== undefined) return { ...facts, isStatusUnknown: true }
  facts.changes = {}
  facts.files = {}
  for (const { path, state } of status.changes) {
    const kind = KIND[state]
    facts.changes[kind] = (facts.changes[kind] ?? 0) + 1
    const listed = (facts.files[kind] ??= [])
    if (listed.length < EXPANDED) listed.push(path)
  }
  // With no remote the engine counts every commit as unpublished, and none of them can be pushed anywhere.
  if (copy.remote !== null) facts.unpushed = status.unpublished
  return facts
}

const tally = (n: number, word: string): Span[] => (n > 0 ? [[`${n} ${word}`, { tabular: true }]] : [])
const taken = (counts: readonly Span[]) => counts.reduce((n, [text]) => n + SEP.length + text.length, 0)

export const envRow = (facts: Omit<EnvFacts, 'path'>, cols: number): Span[] => {
  const { folder, branch, changes = {} } = facts
  const kinds = KINDS.flatMap(kind => tally(changes[kind] ?? 0, kind))
  const total = tally(KINDS.reduce((n, kind) => n + (changes[kind] ?? 0), 0), 'changed')
  // No count where none could be read: a row with none reads as a clean copy.
  const unknown: Span[] = facts.isStatusUnknown === true ? [['status unknown', DIM]] : []
  const unpushed = tally(facts.unpushed ?? 0, 'unpushed')

  // Several kinds are a detail the total can stand for; a cut name is lost.
  const names = cells(folder) + (branch === undefined ? 0 : SEP.length + cells(branch))
  const isSplit = kinds.length < 2 || LABEL + names + taken([...kinds, ...unpushed]) <= cols
  const counts = [...unknown, ...(isSplit ? kinds : total), ...unpushed]

  // The counts are short and are the news, so the names get what they leave.
  const room = cols - LABEL - taken(counts)
  const row: Span[] = [named('env')]
  if (branch === undefined) {
    row.push([clip(folder, room)])
  } else {
    // The folder is cut, then left out, before the branch loses a cell: the window already names the project.
    const left = room - SEP.length - cells(branch)
    if (left >= Math.min(cells(folder), MIN_NAME)) row.push([clip(folder, left)], [SEP, DIM], [branch])
    else row.push([clip(branch, room)])
  }
  for (const count of counts) row.push([SEP, DIM], count)
  return fit(row, cols)
}

// The words carry the meaning; a color only tells the groups apart at a glance.
const SWATCH: Record<ChangeKind, TextProps['color']> = {
  conflicted: 'error',
  new: 'success',
  modified: 'warning',
  deleted: 'error',
}

// The name at full strength, the folders before it dim: a list is read by its names.
const pathSpans = (path: string, max: number, posix: boolean, style?: TextProps): Span[] => {
  const cut = clipStart(oneLine(path), max)
  // An untracked folder's path ends in a separator.
  const name = cut.search(posix ? /[^/]+\/*$/ : /[^\\/]+[\\/]*$/)
  return name > 0 ? [[cut.slice(0, name), DIM], [cut.slice(name), style]] : [[cut, style]]
}

// `rest` is a button: its label, and the kind a press leaves expanded.
export type CardGroup = { kind: ChangeKind; head: Span[]; files: Span[][]; rest?: { label: string; expands: ChangeKind | null } }

export const envCard = (
  { path, changes = {}, files = {} }: EnvFacts,
  expanded: ChangeKind | null,
): { path: Span[]; groups: CardGroup[] } => ({
  path: pathSpans(path, CARD_COLS, isPosix(path), { weight: 'semibold' }),
  groups: KINDS.flatMap((kind): CardGroup[] => {
    const count = changes[kind] ?? 0
    if (count === 0) return []
    const listed = files[kind] ?? []
    const isLong = count > LISTED
    const isExpanded = isLong && kind === expanded
    const shown = isLong && !isExpanded ? listed.slice(0, LISTED - 1) : listed
    const left = count - shown.length
    const group: CardGroup = {
      kind,
      head: [['■ ', { color: SWATCH[kind] }], ...tally(count, kind)],
      files: shown.map(file => pathSpans(file, CARD_COLS - CARD_INDENT, isPosix(path))),
    }
    if (isExpanded && left > 0) group.files.push([[`and ${left} more`, DIM]])
    if (isLong) group.rest = { label: isExpanded ? 'show less' : `+${left} more`, expands: isExpanded ? null : kind }
    return [group]
  }),
})
