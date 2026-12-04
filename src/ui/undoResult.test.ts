import { describe, expect, it } from 'vitest'
import type { Game, Series } from '../engine/types'
import { createUndoResultResolver } from './undoResult'

function createGame(gameNumber: number): Game {
  return {
    gameNumber,
    picks: {
      team1: Array.from({ length: 5 }, (_, index) => `team1-${gameNumber}-${index}`),
      team2: Array.from({ length: 5 }, (_, index) => `team2-${gameNumber}-${index}`),
    },
    bans: {
      team1: [`team1-ban-${gameNumber}`],
      team2: [`team2-ban-${gameNumber}`],
    },
    winner: gameNumber % 2 === 0 ? 'team2' : 'team1',
  }
}

const recordedSeries: Series = {
  bestOf: 5,
  team1Name: 'Cinder Hawks',
  team2Name: 'Glass Harbor',
  games: [createGame(1), createGame(2), createGame(3)],
}

const seriesBeforeRecord: Series = {
  ...recordedSeries,
  games: recordedSeries.games.slice(0, 2),
}

describe('createUndoResultResolver', () => {
  it('uses the captured series when called without arguments by the app bar', () => {
    const result = createUndoResultResolver(recordedSeries)()

    expect(result?.series.games.map((game) => game.gameNumber)).toEqual([1, 2])
    expect(result?.restoredDraft.picks.team1).toEqual(
      recordedSeries.games[2]?.picks.team1,
    )
    expect(result?.restoredDraft.bans.team2).toEqual(
      ['team2-ban-3', null, null, null, null],
    )
    expect(result?.savedDraft.picks).toEqual(result?.restoredDraft.picks)
    expect(result?.savedDraft.bans).toEqual(result?.restoredDraft.bans)
    expect(result?.announcement).toBe('Undid Game 3.')
  })

  it('uses the explicitly recorded series passed by the snackbar action', () => {
    const result = createUndoResultResolver(seriesBeforeRecord)(recordedSeries)

    expect(result?.series.games.map((game) => game.gameNumber)).toEqual([1, 2])
    expect(result?.restoredDraft.picks.team1).toEqual(
      recordedSeries.games[2]?.picks.team1,
    )
    expect(result?.announcement).toBe('Undid Game 3.')
  })

  it('defaults the restored draft first pick from the undone game number', () => {
    const twoGameSeries: Series = {
      ...recordedSeries,
      games: [createGame(1), createGame(2)],
    }

    const result = createUndoResultResolver(twoGameSeries)()

    expect(result?.restoredDraft.firstPick).toBe('team2')
    expect(result?.savedDraft).toMatchObject({ firstPick: 'team2' })
  })

  it('returns null when there is no series or no game to undo', () => {
    expect(createUndoResultResolver(null)()).toBeNull()
    expect(
      createUndoResultResolver({ ...recordedSeries, games: [] })(),
    ).toBeNull()
  })
})