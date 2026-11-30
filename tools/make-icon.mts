// Usage: node tools/make-icon.mts | rsvg-convert -o plugin/.claude-plugin/icon.png
// The marketplace takes the listing icon only from the first save or submission; a later change does not reach it.
import { PANEL } from './draw.mts'

const SIZE = 1024
const BG = '#1c2230'
const TEXT = '#e8e6e3'
const DIM = '#9b9993'

// The row as three bars with its two separators between them: the folder, the branch, a count.
const BARS = [250, 180, 110]
const BAR = 92
const DOT = 14
const GAP = 30
const total = BARS.reduce((sum, w) => sum + w, 0) + (BARS.length - 1) * (GAP * 2 + DOT * 2)
const mid = SIZE / 2

const shapes: string[] = []
let x = (SIZE - total) / 2
BARS.forEach((w, i) => {
  if (i > 0) {
    shapes.push(`<circle cx="${x + GAP + DOT}" cy="${mid}" r="${DOT}" fill="${DIM}"/>`)
    x += GAP * 2 + DOT * 2
  }
  shapes.push(`<rect x="${x}" y="${mid - BAR / 2}" width="${w}" height="${BAR}" rx="${BAR / 2}" fill="${TEXT}"/>`)
  x += w
})

process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
<rect width="${SIZE}" height="${SIZE}" fill="${BG}"/>
<rect x="92" y="${mid - 150}" width="${SIZE - 184}" height="300" rx="56" fill="${PANEL}"/>
${shapes.join('\n')}
</svg>
`)
