import { describe, expect, it } from 'vitest'
import { getChampionStatus } from './championStatus'
import type { DraftUsage } from './championStatus'

function createEmptyUsage(): DraftUsage {
  return {
    picks: {
      team1: [null, null, null, null, null],
      team2: [null, null, null, null, null],
    },
    bans: {
      team1: [null, null, null, null, null],
      team2: [null, null, null, null, null],
    },
  }
}

describe('getChampionStatus', () => {
  it('returns available when the champion is not picked, banned, or locked', () => {
    const usage = createEmptyUsage()
    const lockedIds: ReadonlySet<string> = new Set(['champ-99'])

    expect(getChampionStatus('champ-01', usage, lockedIds)).toEqual({
      kind: 'available',
    })
  })

  it('returns picked with the owning team when present in team1 or team2 picks', () => {
    const usage: DraftUsage = {
      picks: {
        team1: ['champ-01', null, null, null, null],
        team2: [null, null, 'champ-02', null, null],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
    }

    expect(getChampionStatus('champ-01', usage, new Set())).toEqual({
      kind: 'picked',
      team: 'team1',
    })
    expect(getChampionStatus('champ-02', usage, new Set())).toEqual({
      kind: 'picked',
      team: 'team2',
    })
  })

  it('returns banned with the owning team when present in team1 or team2 bans', () => {
    const usage: DraftUsage = {
      picks: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      bans: {
        team1: [null, 'champ-03', null, null, null],
        team2: [null, null, null, null, 'champ-04'],
      },
    }

    expect(getChampionStatus('champ-03', usage, new Set())).toEqual({
      kind: 'banned',
      team: 'team1',
    })
    expect(getChampionStatus('champ-04', usage, new Set())).toEqual({
      kind: 'banned',
      team: 'team2',
    })
  })

  it('returns locked when the champion is in lockedIds', () => {
    const usage = createEmptyUsage()
    const lockedIds: ReadonlySet<string> = new Set(['champ-05', 'champ-06'])

    expect(getChampionStatus('champ-05', usage, lockedIds)).toEqual({
      kind: 'locked',
    })
  })

  it('enforces locked > picked > banned > available precedence', () => {
    const usage: DraftUsage = {
      picks: {
        team1: ['champ-01', 'champ-02', null, null, null],
        team2: [null, null, null, null, null],
      },
      bans: {
        team1: ['champ-03', null, null, null, null],
        team2: ['champ-02', null, null, null, null],
      },
    }
    const lockedIds: ReadonlySet<string> = new Set(['champ-01', 'champ-03'])

    expect(getChampionStatus('champ-01', usage, lockedIds)).toEqual({
      kind: 'locked',
    })
    expect(getChampionStatus('champ-03', usage, lockedIds)).toEqual({
      kind: 'locked',
    })
    expect(getChampionStatus('champ-02', usage, lockedIds)).toEqual({
      kind: 'picked',
      team: 'team1',
    })
  })
})
