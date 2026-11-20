import { describe, expect, it } from 'vitest'
import type { BestOf, Game, Series } from './types'
import { createSeries, getWins, isSeriesOver } from './rules'

const makeSeries = (bestOf: BestOf, games: Game[] = []): Series => ({
  bestOf,
  team1Name: 'Red Foxes',
  team2Name: 'Blue Jays',
  games,
})

const makeGame = (gameNumber: number, winner: Game['winner']): Game => ({
  gameNumber,
  picks: {
    team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
    team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
  },
  winner,
})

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