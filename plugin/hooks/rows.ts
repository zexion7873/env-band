import type { TextProps, VcsStatusResult, VcsWorkingCopy } from 'claude-code'

import type { EnvFacts } from '../types'

// A folder cut shorter than this names nothing, so it is left out instead.
const MIN_NAME = 8
export const SEP = ' · '
const DIM: TextProps = { dimColor: true }
// One width with the sibling bands' labels, in the mono face, so every row starts in one column under a proportional face too.
const LABEL = 7
const named = (name: string): Span => [name.padEnd(LABEL), { dimColor: true, mono: true }]

export type Span = [text: string, style?: TextProps]

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹯＀-｠￠-￦\u{1f300}-\u{1faff}]/u
const width = (ch: string) => (WIDE.test(ch) ? 2 : 1)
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

// Another system's `vcs.detect` hook may answer a branch over several lines; the row is one.
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

const base = (path: string) => oneLine(path.split(/[\\/]+/).filter(part => part !== '').pop() ?? path)

export const toFacts = (root: string, copy: VcsWorkingCopy | null, status: VcsStatusResult | null): EnvFacts => {
  if (copy === null || status === null) return { folder: base(root) }
  // A linked worktree's own folder is named after the worktree; the main copy's is the project.
  const facts: EnvFacts = { folder: base(copy.mainRoot ?? copy.root) }
  if (copy.branch !== null) facts.branch = oneLine(copy.branch)
  else if (copy.revision !== null) facts.branch = `detached ${copy.revision.slice(0, 7)}`
  if (status.unknown !== undefined) return { ...facts, isStatusUnknown: true }
  facts.changed = status.changes.length
  // With no remote the engine counts every commit as unpublished, and none of them can be pushed anywhere.
  if (copy.remote !== null) facts.unpushed = status.unpublished
  return facts
}

export const envRow = (facts: EnvFacts, cols: number): Span[] => {
  const counts: Span[] = []
  // No count where none could be read: a row with none reads as a clean copy.
  if (facts.isStatusUnknown === true) counts.push(['status unknown', DIM])
  if (facts.changed !== undefined && facts.changed > 0) counts.push([`${facts.changed} changed`, { tabular: true }])
  if (facts.unpushed !== undefined && facts.unpushed > 0) counts.push([`${facts.unpushed} unpushed`, { tabular: true }])

  // The counts are short and are the news, so the names get what they leave.
  const room = cols - LABEL - counts.reduce((n, [text]) => n + SEP.length + text.length, 0)
  const row: Span[] = [named('env')]
  const { folder, branch } = facts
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
