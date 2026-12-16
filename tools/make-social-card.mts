// Usage: node tools/make-social-card.mts | rsvg-convert -o docs/social-card.png
// The text is plugin.json's description, so editing it stales the card.
// GitHub has no API for the social preview: the PNG is uploaded by hand at Settings → General → Social preview.
import { readFileSync } from 'node:fs'

import { PANEL, row, sample } from './draw.mts'

const plugin = JSON.parse(readFileSync(new URL('../plugin/.claude-plugin/plugin.json', import.meta.url), 'utf8'))
const [tagline, rest] = (plugin.description as string).split(': ')
const [accent, promise] = (rest ?? '').split('. ')
if (accent === '' || promise === undefined)
  throw new Error('plugin.json description no longer reads "<tagline>: <accent>. <promise>"')

const W = 1280
const H = 640
const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif"
const BG = '#1c2230'
const ACCENT = '#5b8fe0'
// The panel's width in cells: the row gives its kinds of change as one total there, and would lose the folder much narrower.
const COLS = 64
const SIZE = 25
const CELL = 15
const X = 96

process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<rect width="${W}" height="${H}" fill="${BG}"/>
<text x="${X}" y="196" font-size="92" font-weight="700" fill="#f0f2f5">env-band</text>
<text x="${X}" y="264" font-size="30" fill="#b8bec9">${tagline}</text>
<text x="${X}" y="312" font-size="28" font-weight="700" fill="${ACCENT}">${accent}</text>
<rect x="${X}" y="368" width="${W - X * 2}" height="100" rx="18" fill="${PANEL}"/>
<g font-family="Menlo, Consolas, monospace" font-size="${SIZE}">
${row(sample(COLS), { x: X + 40, y: 427, cell: CELL })}
</g>
<text x="${X}" y="528" font-size="23" fill="#7d8592">${promise}. No network, no model calls, no files written.</text>
</svg>
`)
