// Usage: node tools/make-hero.mts [OUT.svg]   (no argument overwrites docs/band.svg)
import { writeFileSync } from 'node:fs'

import { columns, PANEL, row, sample } from './draw.mts'

const out = process.argv[2] ?? new URL('../docs/band.svg', import.meta.url).pathname

const SIZE = 13
const CELL = 8
const PAD = 16
const spans = sample(100)

const width = PAD * 2 + columns(spans) * CELL
const height = 44
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${SIZE}">
<rect width="${width}" height="${height}" rx="10" fill="${PANEL}"/>
${row(spans, { x: PAD, y: 27, cell: CELL })}
</svg>
`
writeFileSync(out, svg)
console.log(`${out} ${width}x${height}`)
