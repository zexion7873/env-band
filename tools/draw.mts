// Shared by the generators under tools/: lays a row built by the mod's own envRow() out as SVG.
// The facts are a sample. The colors stand in for theme keys, which only a live surface resolves.
import { cells, envRow } from '../plugin/hooks/rows.ts'
import type { Span } from '../plugin/hooks/rows.ts'

export const PANEL = '#262624'
const TEXT = '#e8e6e3'
const DIM = '#9b9993'

const FACTS = { folder: 'payments-api', branch: 'fix/retry-timeout', changes: { new: 1, modified: 2 }, unpushed: 2 }

export const sample = (cols: number): Span[] => envRow(FACTS, cols)

export const columns = (spans: readonly Span[]) => spans.reduce((n, [text]) => n + cells(text), 0)

type Place = { x: number; y: number; cell: number }

const n = (v: number) => +v.toFixed(1)
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// One cell a character, each run of text held to its cells with textLength: the fonts a reader has differ in width.
export const row = (spans: readonly Span[], at: Place) => {
  const out: string[] = []
  let col = 0
  for (const [text, style = {}] of spans) {
    if (style.color !== undefined) throw new Error(`no literal for the theme key "${style.color}": add it here`)
    const word = text.trim()
    if (word !== '') {
      const lead = text.length - text.trimStart().length
      const x = at.x + (col + lead) * at.cell
      out.push(
        `<text x="${n(x)}" y="${at.y}" textLength="${n(cells(word) * at.cell)}" fill="${style.dimColor ? DIM : TEXT}">${escape(word)}</text>`,
      )
    }
    col += cells(text)
  }
  return out.join('\n')
}
