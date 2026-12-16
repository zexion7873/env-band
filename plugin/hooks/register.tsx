import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ChangeKind, EnvFacts } from '../types'
import { CARD_INDENT, envCard, envRow, toFacts } from './rows'
import type { Span } from './rows'

// Change the tag with EnvFacts: a reload then reads the stored facts as none, not as facts missing a field.
const facts = atom({ plugin: 'env-band', key: 'facts' } as const, null as EnvFacts | null, { shape: 'facts-3' })
const expanded = atom({ plugin: 'env-band', key: 'expanded' } as const, null as ChangeKind | null)

// A band that fails to read must not fail the turn or tool call it watches.
const quiet = () => {}

// Calls made side by side each start a read, and an earlier one may answer last: only the newest read is written.
let newest = 0

// The session's root, not its cwd: a shell `cd` moves the second, and the engine reads status only for the session's own repository.
const refresh = ($: EngineInterface) => {
  const mine = ++newest
  return $.session
    .root()
    .then(async root => {
      const copy = await $.vcs.detect({ path: root })
      // `vcs.status` refuses a relative path.
      const status = copy === null ? null : await $.vcs.status({ path: copy.root })
      if (mine === newest) await update($, facts, () => toFacts(root, copy, status))
    })
    .catch(quiet)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await refresh($)
    return next(e)
  })

  // No session.start follows these, and /clear empties the session's state: without this the row is gone until the next turn.
  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    await refresh($)
    return next(e)
  })

  // What was committed or pushed outside the session shows once the person writes again; no timer reads an idle copy.
  on('turn.start', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) await refresh($)
    return r
  })

  // A refused call ran nothing, and one the tool held read-only changed nothing.
  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    if (r.deny === undefined && r.isReadOnly !== true) await refresh($)
    return r
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    await refresh($)
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)
    if (e.props.hasSurvey) return below

    const known = await read($, facts)
    if (known === null) return below

    const { Box, Button, Text } = $.ui.resolve(e)
    const draw = ([text, style = {}]: Span, i: number) => (
      <Text key={`${i}`} {...style}>
        {text}
      </Text>
    )
    // One Text, cut at the edge: sibling Texts wrap into columns once the line overflows.
    const line = <Text wrap="truncate-end">{envRow(known, e.props.bodyColumns).map(draw)}</Text>
    if (e.surface === 'terminal') {
      return (
        <Box flexDirection="column">
          {below}
          {line}
        </Box>
      )
    }

    const card = envCard(known, await read($, expanded))
    return (
      <Box flexDirection="column">
        {below}
        <Box key="env" flexDirection="row" alignItems="center">
          {line}
          {/* The desktop pops an absolute hover reveal above its keyed Box as a card. No key on a Box inside it: a redraw would reopen the wrong card. */}
          <Box
            position="absolute"
            top={0}
            left={0}
            display="none"
            hover={{ display: 'flex' }}
            flexDirection="column"
            rowGap={0.5}
          >
            <Text>{card.path.map(draw)}</Text>
            {card.groups.map(({ kind, head, files, rest }) => (
              <Box flexDirection="column">
                <Text>{head.map(draw)}</Text>
                <Box flexDirection="column" paddingLeft={CARD_INDENT}>
                  {files.map(file => (
                    <Text>{file.map(draw)}</Text>
                  ))}
                </Box>
                {/* The desktop's button is taller than a line and insets its label: without the padding its focus ring covers the file above, and the label leaves the files' column. */}
                {rest && (
                  <Box flexDirection="row" paddingLeft={CARD_INDENT / 2} paddingTop={0.75} paddingBottom={0.25}>
                    <Button key={`rest:${kind}`} plain dimColor onPress={() => update($, expanded, () => rest.expands)}>
                      {rest.label}
                    </Button>
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    )
  })
}
