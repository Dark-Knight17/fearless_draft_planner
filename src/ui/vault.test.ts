import { describe, expect, it } from 'vitest'
import type { Game, Series, Team } from '../engine/types'
import { getLockGameMap, getVaultGames } from './vault'

function makeGame(
  gameNumber: number,
  winner: Team,
  startIndex: number,
  bans?: Partial<Record<Team, string[]>>,
): Game {
  const team1: string[] = []
  const team2: string[] = []

  for (let offset = 0; offset < 5; offset += 1) {
    team1.push(`champ-${String(startIndex + offset).padStart(2, '0')}`)
    team2.push(`champ-${String(startIndex + 5 + offset).padStart(2, '0')}`)
  }

  return bans === undefined
    ? { gameNumber, picks: { team1, team2 }, winner }
    : { gameNumber, picks: { team1, team2 }, bans, winner }
}

describe('vault helpers', () => {
  it('returns empty collections when no games are recorded', () => {
    const series: Series = {
      bestOf: 3,
      team1Name: 'Emerald Wolves',
      team2Name: 'Amber Hawks',
      games: [],
    }

    expect(getVaultGames(series)).toEqual([])
    expect(getLockGameMap(series).size).toBe(0)
  })

  it('extracts recorded games in order without bans and maps picks for a 2-game series', () => {
    const game1 = makeGame(1, 'team1', 1, {
      team1: ['champ-81', 'champ-82'],
      team2: ['champ-83'],
    })
    const game2 = makeGame(2, 'team2', 11, {
      team1: ['champ-84'],
      team2: ['champ-85', 'champ-86'],
    })
    const series: Series = {
      bestOf: 3,
      team1Name: 'Emerald Wolves',
      team2Name: 'Amber Hawks',
      games: [game1, game2],
    }

    const vaultGames = getVaultGames(series)
    expect(vaultGames).toEqual([
      {
        gameNumber: 1,
        winner: 'team1',
        picks: {
          team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
          team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
        },
      },
      {
        gameNumber: 2,
        winner: 'team2',
        picks: {
          team1: ['champ-11', 'champ-12', 'champ-13', 'champ-14', 'champ-15'],
          team2: ['champ-16', 'champ-17', 'champ-18', 'champ-19', 'champ-20'],
        },
      },
    ])
    expect('bans' in vaultGames[0]!).toBe(false)
    expect('bans' in vaultGames[1]!).toBe(false)

    const lockGameMap = getLockGameMap(series)
    expect(lockGameMap.size).toBe(20)
    expect(lockGameMap.get('champ-01')).toBe(1)
    expect(lockGameMap.get('champ-10')).toBe(1)
    expect(lockGameMap.get('champ-11')).toBe(2)
    expect(lockGameMap.get('champ-20')).toBe(2)
    expect(lockGameMap.has('champ-81')).toBe(false)
    expect(lockGameMap.has('champ-86')).toBe(false)
  })

  it('tracks all 50 locked champions across a 5-game series', () => {
    const series: Series = {
      bestOf: 5,
      team1Name: 'Emerald Wolves',
      team2Name: 'Amber Hawks',
      games: [
        makeGame(1, 'team1', 1),
        makeGame(2, 'team2', 11),
        makeGame(3, 'team1', 21),
        makeGame(4, 'team2', 31),
        makeGame(5, 'team1', 41),
      ],
    }

    const vaultGames = getVaultGames(series)
    expect(vaultGames.map((game) => game.gameNumber)).toEqual([1, 2, 3, 4, 5])
    expect(vaultGames.map((game) => game.winner)).toEqual([
      'team1',
      'team2',
      'team1',
      'team2',
      'team1',
    ])

    const lockGameMap = getLockGameMap(series)
    expect(lockGameMap.size).toBe(50)
    expect(lockGameMap.get('champ-01')).toBe(1)
    expect(lockGameMap.get('champ-15')).toBe(2)
    expect(lockGameMap.get('champ-27')).toBe(3)
    expect(lockGameMap.get('champ-39')).toBe(4)
    expect(lockGameMap.get('champ-50')).toBe(5)
  })

  it('keeps the earliest game number if a champion ever appears in multiple games', () => {
    const game1 = makeGame(1, 'team1', 1)
    const game2: Game = {
      gameNumber: 2,
      winner: 'team2',
      picks: {
        team1: ['champ-01', 'champ-12', 'champ-13', 'champ-14', 'champ-15'],
        team2: ['champ-08', 'champ-17', 'champ-18', 'champ-19', 'champ-20'],
      },
    }
    const series: Series = {
      bestOf: 3,
      team1Name: 'Emerald Wolves',
      team2Name: 'Amber Hawks',
      games: [game1, game2],
    }

    const lockGameMap = getLockGameMap(series)
    expect(lockGameMap.get('champ-01')).toBe(1)
    expect(lockGameMap.get('champ-08')).toBe(1)
    expect(lockGameMap.get('champ-12')).toBe(2)
  })

  it('clones pick arrays so mutating returned vault games does not mutate the series', () => {
    const series: Series = {
      bestOf: 3,
      team1Name: 'Emerald Wolves',
      team2Name: 'Amber Hawks',
      games: [makeGame(1, 'team1', 1)],
    }

    const vaultGames = getVaultGames(series)
    vaultGames[0]!.picks.team1[0] = 'champ-99'
    vaultGames[0]!.picks.team2.push('champ-98')

    expect(series.games[0]!.picks.team1).toEqual([
      'champ-01',
      'champ-02',
      'champ-03',
      'champ-04',
      'champ-05',
    ])
    expect(series.games[0]!.picks.team2).toEqual([
      'champ-06',
      'champ-07',
      'champ-08',
      'champ-09',
      'champ-10',
    ])
  })
})
