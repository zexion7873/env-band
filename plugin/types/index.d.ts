export type ChangeKind = 'conflicted' | 'new' | 'modified' | 'deleted'

// What the row says about the session's folder. Outside a repository only `folder` is set.
export type EnvFacts = {
  // The repository's main folder name, a linked worktree's included; outside a repository, the session root's.
  folder: string
  // The branch, or `detached <revision>` on none; absent where the copy has neither.
  branch?: string
  // Entries the engine lists as uncommitted, by kind, a kind with none absent: an untracked folder is one new, a rename one new and one deleted.
  changes?: Partial<Record<ChangeKind, number>>
  // Absent in a repository with no remote, where every commit counts as unpublished.
  unpushed?: number
  // True when the folder is in a repository whose status the engine would not give.
  isStatusUnknown?: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'env-band': {
      facts: Shaped<EnvFacts | null>
    }
  }
}
