import { describe, expect, it } from 'vitest'
import type { Champion } from '../src/data/championParser'
import { createChampionNameResolver } from '../src/data/championResolver'
import {
  buildForkedSeries,
  getForkableGameNumbers,
  inferBestOf,
} from '../src/data/seriesFork'
import { importSeriesFromCsvFiles } from '../src/data/seriesImport'
import { getLockedChampions } from '../src/engine/rules'
import gamesCsv from './games.csv?raw'
import rostersCsv from './rosters.csv?raw'
import seriesCsv from './series.csv?raw'

const SAMPLE_CHAMPION_PAIRS: readonly (readonly [id: string, name: string])[] =
  [
    ['Aatrox', 'Aatrox'],
    ['Ahri', 'Ahri'],
    ['Alistar', 'Alistar'],
    ['Aphelios', 'Aphelios'],
    ['Ashe', 'Ashe'],
    ['Azir', 'Azir'],
    ['Braum', 'Braum'],
    ['Caitlyn', 'Caitlyn'],
    ['Camille', 'Camille'],
    ['Corki', 'Corki'],
    ['Ezreal', 'Ezreal'],
    ['Gnar', 'Gnar'],
    ['Gragas', 'Gragas'],
    ['Hwei', 'Hwei'],
    ['JarvanIV', 'Jarvan IV'],
    ['Jax', 'Jax'],
    ['Jayce', 'Jayce'],
    ['Jinx', 'Jinx'],
    ['Kaisa', "Kai'Sa"],
    ['KSante', "K'Sante"],
    ['Leblanc', 'LeBlanc'],
    ['LeeSin', 'Lee Sin'],
    ['Leona', 'Leona'],
    ['Lucian', 'Lucian'],
    ['Lulu', 'Lulu'],
    ['Lux', 'Lux'],
    ['Maokai', 'Maokai'],
    ['MonkeyKing', 'Wukong'],
    ['Nami', 'Nami'],
    ['Nautilus', 'Nautilus'],
    ['Nocturne', 'Nocturne'],
    ['Orianna', 'Orianna'],
    ['Ornn', 'Ornn'],
    ['Poppy', 'Poppy'],
    ['Rakan', 'Rakan'],
    ['Renata', 'Renata Glasc'],
    ['Renekton', 'Renekton'],
    ['Rumble', 'Rumble'],
    ['Sejuani', 'Sejuani'],
    ['Sylas', 'Sylas'],
    ['Syndra', 'Syndra'],
    ['Taliyah', 'Taliyah'],
    ['Thresh', 'Thresh'],
    ['Varus', 'Varus'],
    ['Vi', 'Vi'],
    ['Viego', 'Viego'],
    ['Viktor', 'Viktor'],
    ['Xayah', 'Xayah'],
    ['XinZhao', 'Xin Zhao'],
    ['Zeri', 'Zeri'],
  ]

function makeSampleCatalog(): Champion[] {
  return SAMPLE_CHAMPION_PAIRS.map(([id, name]) => ({
    id,
    name,
    iconUrl: `https://example.test/img/${id}.png`,
    tags: ['Fighter'],
  }))
}

describe('samples CSV pack', () => {
  it('imports three series, ignores the benched row, preserves the unfinished game, and forks the Bo5 at game 3 with 30 locks', () => {
    const imported = importSeriesFromCsvFiles([
      { name: 'series.csv', text: seriesCsv },
      { name: 'games.csv', text: gamesCsv },
      { name: 'rosters.csv', text: rostersCsv },
    ])

    expect(imported.ok).toBe(true)
    if (!imported.ok) {
      return
    }

    expect(imported.value).toHaveLength(3)

    const bo5 = imported.value.find((series) => series.id === 'sample-bo5-01')
    const bo3 = imported.value.find((series) => series.id === 'sample-bo3-01')
    const unfinished = imported.value.find(
      (series) => series.id === 'sample-unfinished-01',
    )

    expect(bo5).toBeDefined()
    expect(bo3).toBeDefined()
    expect(unfinished).toBeDefined()
    if (
      bo5 === undefined ||
      bo3 === undefined ||
      unfinished === undefined
    ) {
      return
    }

    // Benched-player row (inactive, empty champion) on Bo5 Game 1 is ignored.
    const bo5Game1 = bo5.games[0]
    expect(bo5Game1).toBeDefined()
    expect(bo5Game1?.picksByTeamId['team-ch']).toHaveLength(5)
    expect(bo5Game1?.picksByTeamId['team-gh']).toHaveLength(5)
    expect(bo5Game1?.picksByTeamId['team-ch']).not.toContain('')

    // Bo5 (3-2) can be forked after games 1 to 4.
    const bo5BestOf = inferBestOf(bo5)
    expect(bo5BestOf).toBe(5)
    expect(getForkableGameNumbers(bo5, bo5BestOf)).toEqual([1, 2, 3, 4])

    // No champion repeated within the Bo5 (50 distinct picks across 5 games).
    const allBo5Picks = bo5.games.flatMap((game) =>
      Object.values(game.picksByTeamId).flat(),
    )
    expect(allBo5Picks).toHaveLength(50)
    expect(new Set(allBo5Picks).size).toBe(50)

    // Forking Bo5 at game 3 produces 30 locked champions under Fearless rules.
    const resolveChampionName = createChampionNameResolver(makeSampleCatalog())
    const forkResult = buildForkedSeries(bo5, resolveChampionName, 3, bo5BestOf)
    expect(forkResult.ok).toBe(true)
    if (!forkResult.ok) {
      return
    }

    expect(forkResult.value.games).toHaveLength(3)
    expect(getLockedChampions(forkResult.value).size).toBe(30)

    // Bo3 (2-1) resolves cleanly and has no repeated champions.
    const bo3BestOf = inferBestOf(bo3)
    expect(bo3BestOf).toBe(3)
    expect(bo3.validGameCount).toBe(3)
    expect(getForkableGameNumbers(bo3, bo3BestOf)).toEqual([1, 2])
    const allBo3Picks = bo3.games.flatMap((game) =>
      Object.values(game.picksByTeamId).flat(),
    )
    expect(allBo3Picks).toHaveLength(30)
    expect(new Set(allBo3Picks).size).toBe(30)
    const bo3Fork = buildForkedSeries(bo3, resolveChampionName, 2, bo3BestOf)
    expect(bo3Fork.ok).toBe(true)
    if (bo3Fork.ok) {
      expect(getLockedChampions(bo3Fork.value).size).toBe(20)
    }

    // Unfinished game is preserved on the third series.
    expect(unfinished.validGameCount).toBe(1)
    expect(unfinished.games).toHaveLength(2)
    expect(unfinished.games[1]?.finished).toBe(false)
    expect(unfinished.games[1]?.winnerTeamId).toBeNull()
  })
})
