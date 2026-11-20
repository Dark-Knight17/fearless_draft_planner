import { describe, expect, it } from 'vitest'
import type { Game, Series } from './types'
import { deserializeSeries, serializeSeries } from './serialization'

const makeGame = (gameNumber: number, winner: Game['winner']): Game => {
  const firstChampionNumber = (gameNumber - 1) * 10 + 1

  return {
    gameNumber,
    picks: {
      team1: Array.from({ length: 5 }, (_, index) =>
        `champ-${String(firstChampionNumber + index).padStart(2, '0')}`,
      ),
      team2: Array.from({ length: 5 }, (_, index) =>
        `champ-${String(firstChampionNumber + index + 5).padStart(2, '0')}`,
      ),
    },
    winner,
  }
}

const makeSeries = (): Series => {
  const firstGame = makeGame(1, 'team1')
  firstGame.bans = { team1: ['ban-01'], team2: ['ban-02'] }

  return {
    bestOf: 3,
    team1Name: 'Red Foxes',
    team2Name: 'Blue Jays',
    games: [firstGame],
  }
}

describe('serializeSeries', () => {
  it('round trips a series with picks, bans, and a winner', () => {
    const series = makeSeries()

    expect(deserializeSeries(serializeSeries(series))).toEqual({
      ok: true,
      value: series,
    })
  })
})

describe('deserializeSeries', () => {
  it('returns InvalidSeries for corrupted JSON text', () => {
    expect(deserializeSeries('{')).toEqual({
      ok: false,
      error: { code: 'InvalidSeries' },
    })
  })

  it('rejects a series with an unsupported best-of value', () => {
    const data = { ...makeSeries(), bestOf: 2 }

    expect(deserializeSeries(JSON.stringify(data))).toEqual({
      ok: false,
      error: { code: 'InvalidSeries' },
    })
  })

  it('rejects malformed game fields', () => {
    const data = {
      ...makeSeries(),
      games: [{ gameNumber: 1, picks: { team1: [], team2: null }, winner: 'team1' }],
    }

    expect(deserializeSeries(JSON.stringify(data))).toEqual({
      ok: false,
      error: { code: 'InvalidSeries' },
    })
  })

  it('returns rule errors for a game with too few picks', () => {
    const game = makeGame(1, 'team1')
    game.picks.team1.pop()
    const data = { ...makeSeries(), games: [game] }

    expect(deserializeSeries(JSON.stringify(data))).toEqual({
      ok: false,
      error: { code: 'WrongPickCount', team: 'team1' },
    })
  })

  it('returns rule errors when a game reuses a champion', () => {
    const game = makeGame(1, 'team1')
    game.picks.team2[0] = game.picks.team1[0]
    const data = { ...makeSeries(), games: [game] }

    expect(deserializeSeries(JSON.stringify(data))).toEqual({
      ok: false,
      error: { code: 'DuplicateInGame', championId: 'champ-01' },
    })
  })

  it('rejects a later game that picks a champion locked earlier', () => {
    const firstGame = makeGame(1, 'team1')
    const secondGame = makeGame(2, 'team2')
    secondGame.picks.team1[0] = 'champ-01'
    const data = { ...makeSeries(), games: [firstGame, secondGame] }

    expect(deserializeSeries(JSON.stringify(data))).toEqual({
      ok: false,
      error: { code: 'ChampionLocked', championId: 'champ-01' },
    })
  })

  it('rejects recorded games after a series has ended', () => {
    const data: Series = {
      bestOf: 1,
      team1Name: 'Red Foxes',
      team2Name: 'Blue Jays',
      games: [makeGame(1, 'team1'), makeGame(2, 'team2')],
    }

    expect(deserializeSeries(JSON.stringify(data))).toEqual({
      ok: false,
      error: { code: 'SeriesOver' },
    })
  })
})