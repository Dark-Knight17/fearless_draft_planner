import { describe, expect, it } from 'vitest'
import type { BestOf, Game, Series } from './types'
import {
  createSeries,
  getAvailableChampions,
  getLockedChampions,
  getWins,
  isSeriesOver,
  recordGame,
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

describe('recordGame', () => {
  it('records a copied game without mutating the source series', () => {
    const series = makeSeries(3)
    const game = makeGame(1, 'team1')
    const bans = { team1: ['champ-99'] }
    game.bans = bans

    const result = recordGame(series, game)

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Expected the game to be recorded')

    game.picks.team1[0] = 'changed-pick'
    bans.team1[0] = 'changed-ban'

    expect(series.games).toEqual([])
    expect(result.value.games[0].picks.team1[0]).toBe('champ-01')
    expect(result.value.games[0].bans?.team1).toEqual(['champ-99'])
  })

  it('rejects a game number that is not the next in sequence', () => {
    const result = recordGame(makeSeries(3), makeGame(2, 'team1'))

    expect(result).toEqual({ ok: false, error: { code: 'WrongGameNumber' } })
  })

  it('reports the team with too few picks', () => {
    const game = makeGame(1, 'team1')
    game.picks.team1.pop()

    expect(recordGame(makeSeries(3), game)).toEqual({
      ok: false,
      error: { code: 'WrongPickCount', team: 'team1' },
    })
  })

  it('reports the team with too many picks', () => {
    const game = makeGame(1, 'team1')
    game.picks.team2.push('champ-99')

    expect(recordGame(makeSeries(3), game)).toEqual({
      ok: false,
      error: { code: 'WrongPickCount', team: 'team2' },
    })
  })

  it('reports the team with too many bans', () => {
    const game = makeGame(1, 'team1')
    game.bans = { team1: Array.from({ length: 6 }, (_, index) => `ban-${index}`) }

    expect(recordGame(makeSeries(3), game)).toEqual({
      ok: false,
      error: { code: 'WrongBanCount', team: 'team1' },
    })
  })

  it('reports too many bans for team2', () => {
    const game = makeGame(1, 'team1')
    game.bans = { team2: Array.from({ length: 6 }, (_, index) => `ban-${index}`) }

    expect(recordGame(makeSeries(3), game)).toEqual({
      ok: false,
      error: { code: 'WrongBanCount', team: 'team2' },
    })
  })

  it('rejects a champion picked more than once in a game', () => {
    const game = makeGame(1, 'team1')
    game.picks.team2[0] = game.picks.team1[0]

    expect(recordGame(makeSeries(3), game)).toEqual({
      ok: false,
      error: { code: 'DuplicateInGame', championId: 'champ-01' },
    })
  })

  it('rejects a champion appearing in both a pick and a ban', () => {
    const game = makeGame(1, 'team1')
    game.bans = { team2: ['champ-01'] }

    expect(recordGame(makeSeries(3), game)).toEqual({
      ok: false,
      error: { code: 'DuplicateInGame', championId: 'champ-01' },
    })
  })

  it('rejects picks locked by an earlier game', () => {
    const first = recordGame(makeSeries(3), makeGame(1, 'team1'))
    if (!first.ok) throw new Error('Expected the first game to be recorded')
    const nextGame = makeGame(2, 'team2')
    nextGame.picks.team2[0] = 'champ-01'

    expect(recordGame(first.value, nextGame)).toEqual({
      ok: false,
      error: { code: 'ChampionLocked', championId: 'champ-01' },
    })
  })

  it('rejects bans of champions locked by an earlier game', () => {
    const first = recordGame(makeSeries(3), makeGame(1, 'team1'))
    if (!first.ok) throw new Error('Expected the first game to be recorded')
    const nextGame = makeGame(2, 'team2')
    nextGame.bans = { team1: ['champ-01'] }

    expect(recordGame(first.value, nextGame)).toEqual({
      ok: false,
      error: { code: 'ChampionLocked', championId: 'champ-01' },
    })
  })

  it('allows a champion banned in one game to be picked in the next', () => {
    const firstGame = makeGame(1, 'team1')
    firstGame.bans = { team1: ['champ-99'] }
    const first = recordGame(makeSeries(3), firstGame)
    if (!first.ok) throw new Error('Expected the first game to be recorded')
    const nextGame = makeGame(2, 'team2')
    nextGame.picks.team1[0] = 'champ-99'

    const result = recordGame(first.value, nextGame)

    expect(result.ok).toBe(true)
  })

  it('accumulates locks while recording all five games of a series', () => {
    let series = makeSeries(5)
    const winners: Game['winner'][] = [
      'team1',
      'team2',
      'team1',
      'team2',
      'team1',
    ]

    for (const [index, winner] of winners.entries()) {
      const result = recordGame(series, makeGame(index + 1, winner))
      if (!result.ok) throw new Error('Expected each game to be recorded')
      series = result.value
    }

    expect(getLockedChampions(series).size).toBe(50)
  })

  it('rejects recording a game after a best-of-one is over', () => {
    const first = recordGame(makeSeries(1), makeGame(1, 'team1'))
    if (!first.ok) throw new Error('Expected the first game to be recorded')

    expect(recordGame(first.value, makeGame(2, 'team2'))).toEqual({
      ok: false,
      error: { code: 'SeriesOver' },
    })
  })
})