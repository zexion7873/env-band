import type { On, VcsStatusResult, VcsWorkingCopy } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { cells, envCard, envRow, toFacts } from '../hooks/rows'
import type { Span } from '../hooks/rows'
import type { ChangeKind, EnvFacts } from '../types'

type RowFacts = Parameters<typeof envRow>[0]

const BAND = {
  plugin: 'env-band',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 3,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 3 },
    view: {},
  },
} as const

const ROOT = '/work/activity-band'

const COPY: VcsWorkingCopy = {
  vcs: 'git',
  root: ROOT,
  mainRoot: ROOT,
  revision: '61d0d63f9a1c4b7e8d2a5c6f0b3e9d8a7c6b5a41',
  branch: 'main',
  defaultBranch: 'main',
  remote: 'git@example.com:someone/activity-band.git',
}

const CLEAN: VcsStatusResult = { changes: [], unpublished: 0, revision: COPY.revision ?? undefined }

const DIRTY: VcsStatusResult = {
  changes: [
    { path: 'rows.ts', state: 'modified' },
    { path: 'notes.md', state: 'untracked' },
    { path: 'band.test.ts', state: 'added' },
  ],
  unpublished: 2,
}

// With the session's MCP tools laid beside the built-in ones the typed call's union is too deep for tsc (TS2589).
function call($: Engine, tool: string, input: Record<string, unknown>) {
  return ($.tool.call as unknown as (input: Record<string, unknown>) => Promise<Record<string, unknown>>)({ tool, ...input })
}

type World = { root?: string; copy?: VcsWorkingCopy | null; status?: VcsStatusResult; isUnreadable?: boolean }

// Stands for the engine: answers the three reads, counts the status reads, and runs every tool call.
const engine = (on: On, world: World = {}) => {
  const seen = { status: 0 }
  on('session.root', () => ({ value: world.root ?? ROOT }))
  on('vcs.detect', () => (world.copy === undefined ? COPY : world.copy))
  on('vcs.status', () => {
    seen.status += 1
    if (world.isUnreadable === true) throw new Error('no disk')
    return world.status ?? DIRTY
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('classic.SessionStart', () => ({}))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', (_, e) => {
    const { command } = e as unknown as { command?: string }
    if (command === 'rm -rf build') return { deny: 'no' } as never
    return (command === 'ls' ? { result: { stdout: 'ran' }, isReadOnly: true } : { result: { stdout: 'ran' } }) as never
  })
  return seen
}

const start = ($: Engine) => $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })

// The band's row is the one Text that is cut at the edge.
const rows = async ($: Engine, surface: 'terminal' | 'desktop' = 'terminal') => {
  const ui = await $.ui.mount({ ...BAND, surface })
  const found = (await ui.findAll({ type: 'Text' })).filter(t => t.props.wrap !== undefined).map(t => [t.props.wrap, t.text])
  await ui.unmount()
  return found
}

const text = (row: readonly Span[]) => row.map(([t]) => t).join('')

const FACTS: RowFacts = { folder: 'activity-band', branch: 'main', changes: { new: 2, modified: 1 }, unpushed: 2 }

test('the row names the folder, the branch and the counts, as one line cut at the edge', async ($, on) => {
  engine(on)
  await start($)

  for (const surface of ['terminal', 'desktop'] as const) {
    expect(await rows($, surface)).toEqual([['truncate-end', 'env    activity-band · main · 2 new · 1 modified · 2 unpushed']])
  }
})

test('a clean copy shows no counts', async ($, on) => {
  engine(on, { status: CLEAN })
  await start($)

  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · main']])
})

test('outside a repository the row is the folder alone, and no status is asked for', async ($, on) => {
  const seen = engine(on, { root: '/work/notes', copy: null })
  await start($)

  expect(await rows($)).toEqual([['truncate-end', 'env    notes']])
  expect(seen.status).toBe(0)
})

test('the band draws nothing before its first reading', async ($, on) => {
  engine(on)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    expect(await ui.keepsBeneath()).toBe(true)
    await ui.unmount()
  }
})

// Each mod's row is asked for alone, so what is beneath is what the engine and any mod wrapping this row drew on it.
test('the band keeps what is beneath its row, and adds its one line', async ($, on) => {
  engine(on)
  await start($)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.keepsBeneath()).toBe(true)
    expect((await ui.findAll({ type: 'Text' })).filter(t => t.props.wrap !== undefined).map(t => t.text)).toEqual([
      'env    activity-band · main · 2 new · 1 modified · 2 unpushed',
    ])
    await ui.unmount()
  }
})

test('the band steps aside for a survey', async ($, on) => {
  engine(on)
  await start($)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true }, surface })
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    expect(await ui.keepsBeneath()).toBe(true)
    await ui.unmount()
  }
})

test('the facts are read again after a call that could change them, and at the start and end of a main turn', async ($, on) => {
  const seen = engine(on)
  await start($)
  expect(seen.status).toBe(1)

  await call($, 'Bash', { command: 'git commit -qm second' })
  expect(seen.status).toBe(2)
  await call($, 'Bash', { command: 'ls' })
  expect(seen.status).toBe(2)
  await call($, 'Bash', { command: 'rm -rf build' })
  expect(seen.status).toBe(2)

  await $.turn.start({ text: 'fix the bug', turnId: 't1' })
  expect(seen.status).toBe(3)
  await $.turn.start({ text: 'map the hooks', turnId: 't2', agentId: 'a1' })
  expect(seen.status).toBe(3)

  await $.turn.complete({ answer: 'done', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })
  expect(seen.status).toBe(4)
})

test('the row follows the copy from one reading to the next', async ($, on) => {
  const world: World = { status: CLEAN }
  engine(on, world)
  await start($)
  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · main']])

  world.status = { changes: [{ path: 'rows.ts', state: 'modified' }], unpublished: 0 }
  await call($, 'Edit', { file_path: `${ROOT}/rows.ts`, old_string: 'a', new_string: 'b' })
  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · main · 1 modified']])

  world.copy = { ...COPY, branch: 'fix/cut-by-cells' }
  world.status = { changes: [], unpublished: 1 }
  await call($, 'Bash', { command: 'git checkout -qb fix/cut-by-cells && git commit -qam cut' })
  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · fix/cut-by-cells · 1 unpushed']])
})

test('the row comes back after /clear, /resume and a fork, which no session.start follows', async ($, on) => {
  const seen = engine(on)

  await $.classic.SessionStart({ source: 'clear' })
  expect(seen.status).toBe(1)
  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · main · 2 new · 1 modified · 2 unpushed']])
  await $.classic.SessionStart({ source: 'resume' })
  expect(seen.status).toBe(2)
  await $.classic.SessionStart({ source: 'fork' })
  expect(seen.status).toBe(3)

  await $.classic.SessionStart({ source: 'compact' })
  await $.classic.SessionStart({ source: 'startup' })
  expect(seen.status).toBe(3)
})

test('a read that fails leaves the call it watched as it was, and the row as it stood', async ($, on) => {
  const world: World = {}
  engine(on, world)
  await start($)

  world.isUnreadable = true
  const answer = await call($, 'Bash', { command: 'git commit -qm second' })
  expect(answer.result).toEqual({ stdout: 'ran' })
  expect(answer.isError).toBeUndefined()
  await $.turn.start({ text: 'fix the bug', turnId: 't1' })
  await $.turn.complete({ answer: 'done', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })

  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · main · 2 new · 1 modified · 2 unpushed']])
})

test('of two reads made side by side, the one started last is the one shown', async ($, on) => {
  on('session.root', () => ({ value: ROOT }))
  on('vcs.detect', () => COPY)
  on('tool.call', () => ({ result: {} }) as never)
  let asked = 0
  let release = () => {}
  const held = new Promise<void>(resolve => {
    release = resolve
  })
  // The first read is answered last, with what the copy held before the second call changed it.
  on('vcs.status', async () => {
    asked += 1
    if (asked > 1) return DIRTY
    await held
    return CLEAN
  })

  const first = call($, 'Bash', { command: 'touch rows.ts' })
  const second = call($, 'Bash', { command: 'git commit -qam second' })
  await second
  release()
  await first

  expect(await rows($)).toEqual([['truncate-end', 'env    activity-band · main · 2 new · 1 modified · 2 unpushed']])
})

test('a linked worktree is named after the main copy, on its own branch', () => {
  const copy = { ...COPY, root: `${ROOT}/.claude/worktrees/try-1`, branch: 'worktree-try-1' }

  expect(toFacts(copy.root, copy, CLEAN)).toEqual({
    folder: 'activity-band',
    path: `${ROOT}/.claude/worktrees/try-1`,
    branch: 'worktree-try-1',
    changes: {},
    files: {},
    unpushed: 0,
  })
  expect(toFacts(copy.root, { ...copy, mainRoot: null }, CLEAN).folder).toBe('try-1')
})

test('a detached HEAD is named by its short revision', () => {
  expect(toFacts(ROOT, { ...COPY, branch: null }, CLEAN).branch).toBe('detached 61d0d63')
  expect(toFacts(ROOT, { ...COPY, branch: null, revision: null }, CLEAN)).toEqual({
    folder: 'activity-band',
    path: ROOT,
    changes: {},
    files: {},
    unpushed: 0,
  })
})

test('a repository with no remote has no unpushed count, whatever the engine counts', () => {
  const facts = toFacts(ROOT, { ...COPY, remote: null, defaultBranch: null }, { changes: [], unpublished: 3 })

  expect(facts).toEqual({ folder: 'activity-band', path: ROOT, branch: 'main', changes: {}, files: {} })
  expect(text(envRow(facts, 100))).toBe('env    activity-band · main')
})

test('a status the engine would not give is said, dim, and not drawn as a clean copy', () => {
  const facts = toFacts(ROOT, COPY, { unknown: "not a Git folder of this session's trusted repository" })

  expect(facts).toEqual({ folder: 'activity-band', path: ROOT, branch: 'main', isStatusUnknown: true })
  expect(text(envRow(facts, 100))).toBe('env    activity-band · main · status unknown')
  expect(envRow(facts, 100).at(-1)).toEqual(['status unknown', { dimColor: true }])
})

test('each change is counted under its kind as the engine lists it: an untracked folder is one new, a rename is one new and one deleted', () => {
  const renamed: VcsStatusResult = {
    changes: [
      { path: 'tracked.txt', state: 'deleted' },
      { path: 'renamed.txt', state: 'added' },
      { path: 'sub/', state: 'untracked' },
    ],
    unpublished: 0,
  }

  expect(toFacts(ROOT, COPY, renamed).changes).toEqual({ deleted: 1, new: 2 })
})

test('every state the engine names has its word, conflicts first, and a kind with none is left out', () => {
  const every: VcsStatusResult = {
    changes: [
      { path: 'a', state: 'deleted' },
      { path: 'b', state: 'modified' },
      { path: 'c', state: 'modified' },
      { path: 'd', state: 'untracked' },
      { path: 'e', state: 'added' },
      { path: 'f', state: 'added' },
      { path: 'g', state: 'conflict' },
    ],
    unpublished: 0,
  }

  expect(text(envRow(toFacts(ROOT, COPY, every), 100))).toBe(
    'env    activity-band · main · 1 conflicted · 3 new · 2 modified · 1 deleted',
  )
  expect(text(envRow({ folder: 'app', changes: { deleted: 4 } }, 100))).toBe('env    app · 4 deleted')
})

test('the folder is the last part of the path, whatever separates the parts', () => {
  expect(toFacts('/work/notes/', null, null)).toEqual({ folder: 'notes', path: '/work/notes/' })
  expect(toFacts('C:\\work\\notes', null, null).folder).toBe('notes')
  expect(toFacts('/', null, null).folder).toBe('/')
})

test('a branch another system answers over several lines is drawn on one', () => {
  expect(toFacts(ROOT, { ...COPY, vcs: 'acme', branch: 'change 1234\n  on trunk' }, CLEAN).branch).toBe('change 1234 on trunk')
})

test('the label is seven cells, dim, in the mono face, and what parts two facts is dim', () => {
  expect(envRow(FACTS, 100)).toEqual([
    ['env    ', { dimColor: true, mono: true }],
    ['activity-band'],
    [' · ', { dimColor: true }],
    ['main'],
    [' · ', { dimColor: true }],
    ['2 new', { tabular: true }],
    [' · ', { dimColor: true }],
    ['1 modified', { tabular: true }],
    [' · ', { dimColor: true }],
    ['2 unpushed', { tabular: true }],
  ])
})

test('several kinds become one total before the folder loses a cell, and a lone kind stays', () => {
  expect(text(envRow(FACTS, 61))).toBe('env    activity-band · main · 2 new · 1 modified · 2 unpushed')
  expect(text(envRow(FACTS, 60))).toBe('env    activity-band · main · 3 changed · 2 unpushed')

  const lone: RowFacts = { folder: 'activity-band', branch: 'main', changes: { modified: 3 } }
  expect(text(envRow(lone, 40))).toBe('env    activity-band · main · 3 modified')
  expect(text(envRow(lone, 39))).toBe('env    activity-ba… · main · 3 modified')
})

test('the folder is cut, then left out, before the branch or a count loses a cell', () => {
  expect(text(envRow(FACTS, 52))).toBe('env    activity-band · main · 3 changed · 2 unpushed')
  expect(text(envRow(FACTS, 50))).toBe('env    activity-b… · main · 3 changed · 2 unpushed')
  expect(text(envRow(FACTS, 47))).toBe('env    activit… · main · 3 changed · 2 unpushed')
  expect(text(envRow(FACTS, 46))).toBe('env    main · 3 changed · 2 unpushed')
})

test('a wide-character folder or branch is cut by cells, not by characters', () => {
  const wideFolder: RowFacts = { folder: '資料夾名稱很長', branch: 'main', changes: { new: 1, modified: 2 } }
  expect(text(envRow(wideFolder, 34))).toBe('env    資料夾… · main · 3 changed')
  expect(text(envRow(wideFolder, 33))).toBe('env    main · 3 changed')

  const wideBranch: RowFacts = { folder: 'app', branch: '修正寬字元的截斷問題', changes: { new: 1, modified: 2 } }
  expect(text(envRow(wideBranch, 30))).toBe('env    修正寬字元… · 3 changed')

  expect(text(envRow({ folder: '資料夾名稱很長' }, 14))).toBe('env    資料夾…')
})

test('no row is wider than the width it was given', () => {
  const widths = Array.from({ length: 120 }, (_, i) => i + 1)
  const over = (facts: RowFacts) => widths.filter(cols => cells(text(envRow(facts, cols))) > cols)

  expect(over(FACTS)).toEqual([])
  expect(over({ folder: 'notes' })).toEqual([])
  expect(over({ folder: '資料夾名稱很長', branch: '修正寬字元的截斷問題', changes: { conflicted: 1, new: 7, modified: 3, deleted: 1 }, unpushed: 345 })).toEqual([])
  expect(over({ folder: 'activity-band', branch: 'detached 61d0d63', isStatusUnknown: true })).toEqual([])
})

// The card as it reads, a file indented under its count.
const card = (facts: EnvFacts, expanded: ChangeKind | null = null) => {
  const { path, groups } = envCard(facts, expanded)
  return [text(path), ...groups.flatMap(g => [text(g.head), ...g.files.map(f => `  ${text(f)}`), ...(g.rest ? [g.rest.label] : [])])]
}
const edits = (n: number): VcsStatusResult => ({
  changes: Array.from({ length: n }, (_, i) => ({ path: `src/${i + 1}.ts`, state: 'modified' as const })),
  unpublished: 0,
})

test('the desktop row reveals a card with the path and the changed files; the terminal draws none', async ($, on) => {
  engine(on)
  await start($)

  const desktop = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const shown = (await desktop.findAll({ type: 'Box' })).find(b => b.props.position === 'absolute')
  expect(shown?.text).toBe('/work/activity-band■ 2 newnotes.mdband.test.ts■ 1 modifiedrows.ts')
  // The app takes its hover from the nearest keyed Box; a key inside the card would shift which card a redraw reopens.
  expect((await desktop.findAll({ type: 'Box' })).map(b => b.key).filter(k => k !== undefined)).toEqual(['env'])
  await desktop.unmount()

  const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await terminal.find({ type: 'Text', text: /notes\.md/ })).toBeUndefined()
  await terminal.unmount()
})

test('the card gives the folder the session works in, a linked worktree its own, and no more where there is nothing to list', () => {
  const worktree = `${ROOT}/.claude/worktrees/try-1`

  expect(card(toFacts(worktree, { ...COPY, root: worktree }, CLEAN))).toEqual([worktree])
  expect(card(toFacts('/work/notes', null, null))).toEqual(['/work/notes'])
  expect(card(toFacts(ROOT, COPY, { unknown: 'no' }))).toEqual([ROOT])
})

test('the card lists six files of a kind, and past six gives five and how many are left', () => {
  expect(card(toFacts(ROOT, COPY, edits(6)))).toEqual([
    ROOT,
    '■ 6 modified',
    '  src/1.ts',
    '  src/2.ts',
    '  src/3.ts',
    '  src/4.ts',
    '  src/5.ts',
    '  src/6.ts',
  ])
  expect(card(toFacts(ROOT, COPY, edits(7))).slice(-2)).toEqual(['  src/5.ts', '+2 more'])
  expect(card(toFacts(ROOT, COPY, edits(4000))).at(-1)).toBe('+3995 more')
})

test('the card dims the folders before a name, and gives each kind a colored square', () => {
  const { path, groups } = envCard(
    toFacts(ROOT, COPY, {
      changes: [
        { path: 'src/hooks/rows.ts', state: 'modified' },
        { path: 'build/out/', state: 'untracked' },
        { path: 'README.md', state: 'deleted' },
        { path: 'a.ts', state: 'conflict' },
      ],
      unpublished: 0,
    }),
    null,
  )
  expect(path).toEqual([['/work/', { dimColor: true }], ['activity-band', { weight: 'semibold' }]])
  expect(groups.map(g => [g.kind, g.head[0]?.[1]?.color])).toEqual([
    ['conflicted', 'error'],
    ['new', 'success'],
    ['modified', 'warning'],
    ['deleted', 'error'],
  ])
  expect(groups.map(g => g.files[0]?.map(([part, style]) => [part, style?.dimColor === true]))).toEqual([
    [['a.ts', false]],
    [['build/', true], ['out/', false]],
    [['src/hooks/', true], ['rows.ts', false]],
    [['README.md', false]],
  ])
})

test('no more of a long list than the card can draw is kept in the state', () => {
  expect(toFacts(ROOT, COPY, edits(4000)).files?.modified).toHaveLength(30)
})

test('a long path in the card loses its start, not the file it names, and is counted in cells', () => {
  const at = (path: string) => card(toFacts(ROOT, COPY, { changes: [{ path, state: 'added' }], unpublished: 0 })).at(-1) ?? ''

  expect(at(`${'a/'.repeat(40)}rows.ts`)).toBe(`  …${'a/'.repeat(17)}rows.ts`)
  expect(cells(at(`${'資料夾/'.repeat(20)}說明.md`))).toBeLessThanOrEqual(44)
  expect(at(`${'資料夾/'.repeat(20)}說明.md`).endsWith('資料夾/說明.md')).toBe(true)
  expect(at('odd\nname.ts')).toBe('  odd name.ts')
})

test('an expanded kind lists up to thirty files, says how many are still left, and offers the way back', () => {
  const seven = card(toFacts(ROOT, COPY, edits(7)), 'modified')
  expect(seven).toHaveLength(10)
  expect(seven.slice(-2)).toEqual(['  src/7.ts', 'show less'])

  const many = card(toFacts(ROOT, COPY, edits(4000)), 'modified')
  expect(many).toHaveLength(34)
  expect(many.slice(-3)).toEqual(['  src/30.ts', '  and 3970 more', 'show less'])

  // Another kind's expansion leaves this one as it was, and a short list has nothing to expand.
  expect(card(toFacts(ROOT, COPY, edits(7)), 'new').at(-1)).toBe('+2 more')
  expect(card(toFacts(ROOT, COPY, edits(6)), 'modified').at(-1)).toBe('  src/6.ts')
})

test('a press on the rest of a list shows it in the card, and a second press puts it away', async ($, on) => {
  const seen = engine(on, { status: edits(7) })
  await start($)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const listed = async () => (await ui.findAll({ type: 'Text', text: /^src\/\d\.ts$/ })).length
  expect(await listed()).toBe(5)

  await ui.press({ key: 'rest:modified' })
  expect(await listed()).toBe(7)
  expect((await ui.find({ key: 'rest:modified' }))?.text).toBe('show less')

  await ui.press({ key: 'rest:modified' })
  expect(await listed()).toBe(5)
  expect((await ui.find({ key: 'rest:modified' }))?.text).toBe('+2 more')
  // A press reads nothing again.
  expect(seen.status).toBe(1)
  await ui.unmount()
})
