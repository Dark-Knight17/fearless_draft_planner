import { describe, expect, it } from 'vitest'
import type { BestOf, Game, Series } from './types'
import {
  createSeries,
  getAvailableChampions,
  getLockedChampions,
  getWins,
  isSeriesOver,
  undoLastGame,
} from './rules'

const makeSeries = (bestOf: BestOf, games: Game[] = []): Series => ({
  bestOf,
  team1Name: 'Red Foxes',
  team2Name: 'Blue Jays',
  games,
})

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

describe('createSeries', () => {
  it('creates a series with no recorded games', () => {
    expect(createSeries(3, 'Red Foxes', 'Blue Jays')).toEqual({
      bestOf: 3,
      team1Name: 'Red Foxes',
      team2Name: 'Blue Jays',
      games: [],
    })
  })
})

describe('getWins', () => {
  it('counts wins from hand-built games', () => {
    const series = makeSeries(5, [
      makeGame(1, 'team1'),
      makeGame(2, 'team2'),
      makeGame(3, 'team1'),
    ])

    expect(getWins(series)).toEqual({ team1: 2, team2: 1 })
  })
})

describe('isSeriesOver', () => {
  it('reports a best-of-one over after one win', () => {
    expect(isSeriesOver(makeSeries(1, [makeGame(1, 'team2')]))).toBe(true)
  })

  it('reports a best-of-three over after two wins', () => {
    expect(
      isSeriesOver(
        makeSeries(3, [makeGame(1, 'team1'), makeGame(2, 'team1')]),
      ),
    ).toBe(true)
  })

  it('reports a best-of-five over after three wins', () => {
    expect(
      isSeriesOver(
        makeSeries(5, [
          makeGame(1, 'team2'),
          makeGame(2, 'team2'),
          makeGame(3, 'team2'),
        ]),
      ),
    ).toBe(true)
  })

  it('keeps a series open before either team reaches the wins needed', () => {
    expect(
      isSeriesOver(makeSeries(3, [makeGame(1, 'team1'), makeGame(2, 'team2')])),
    ).toBe(false)
  })
})

describe('getLockedChampions', () => {
  it('accumulates picks from both teams across five hand-built games', () => {
    const series = makeSeries(
      5,
      Array.from({ length: 5 }, (_, index) => makeGame(index + 1, 'team1')),
    )

    const locked = getLockedChampions(series)

    expect(locked.size).toBe(50)
    expect(locked.has('champ-01')).toBe(true)
    expect(locked.has('champ-50')).toBe(true)
  })

  it('ignores bans and can limit locks to games before a given number', () => {
    const firstGame = {
      ...makeGame(1, 'team1'),
      bans: { team1: ['champ-99'], team2: ['champ-98'] },
    }
    const series = makeSeries(5, [
      firstGame,
      makeGame(2, 'team2'),
      makeGame(3, 'team1'),
    ])

    const locked = getLockedChampions(series, 3)

    expect(locked.size).toBe(20)
    expect(locked.has('champ-21')).toBe(false)
    expect(locked.has('champ-99')).toBe(false)
  })
})

describe('getAvailableChampions', () => {
  it('filters locked picks while preserving the provided catalog order', () => {
    const series = makeSeries(5, [
      makeGame(1, 'team1'),
      makeGame(2, 'team2'),
    ])

    expect(
      getAvailableChampions(series, ['champ-11', 'champ-01', 'champ-21']),
    ).toEqual(['champ-21'])
  })
})

describe('undoLastGame', () => {
  it('returns a series without the last game and leaves the original unchanged', () => {
    const series = makeSeries(3, [
      makeGame(1, 'team1'),
      makeGame(2, 'team2'),
    ])

    expect(undoLastGame(series).games).toEqual([makeGame(1, 'team1')])
    expect(series.games).toHaveLength(2)
  })

  it('keeps an empty series empty', () => {
    const series = makeSeries(1)

    expect(undoLastGame(series).games).toEqual([])
  })
})