import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  validateGameDraftActions,
  type DraftActionType,
  type ExtractedDraftAction,
} from '../scripts/extractDraftActions'
import { generateSampleTables } from '../scripts/generateSamples'
import { normalizeChampionName } from '../src/data/championName'
import type { Champion } from '../src/data/championParser'
import { createChampionNameResolver } from '../src/data/championResolver'
import { parseCsvTable } from '../src/data/csvParser'
import {
  buildForkedSeries,
  getForkableGameNumbers,
  inferBestOf,
} from '../src/data/seriesFork'
import {
  hasDraftActionsTable,
  importSeriesFromCsvFiles,
} from '../src/data/seriesImport'
import {
  aggregateTeamTendencies,
  getSeriesCutoffMs,
  getStartingPlayerIdsForTeam,
  getVsTeamDelta,
  inferPlayerRoles,
} from '../src/data/teamTendencies'
import { getLockedChampions } from '../src/engine/rules'
import { createInitialPoolState } from '../src/ui/poolBoard'
import { getOpponentGamesByChampionId } from '../src/ui/poolScouting'
import { PoolsView } from '../src/ui/PoolsView'
import {
  buildSeriesScoutingContext,
  DEFAULT_SCOUTING_FILTER,
} from '../src/ui/scoutingFilter'
import { TeamTendenciesPanel } from '../src/ui/TeamTendenciesPanel'
import draftActionsCsv from './draft_actions.csv?raw'
import gamesCsv from './games.csv?raw'
import rostersCsv from './rosters.csv?raw'
import seriesCsv from './series.csv?raw'

const SAMPLE_CHAMPION_PAIRS: readonly (readonly [id: string, name: string])[] =
  [
    // Top + Flex
    ['Aatrox', 'Aatrox'],
    ['Ambessa', 'Ambessa'],
    ['Camille', 'Camille'],
    ['Darius', 'Darius'],
    ['Fiora', 'Fiora'],
    ['Gnar', 'Gnar'],
    ['Gwen', 'Gwen'],
    ['Jax', 'Jax'],
    ['Jayce', 'Jayce'],
    ['KSante', "K'Sante"],
    ['Mordekaiser', 'Mordekaiser'],
    ['Ornn', 'Ornn'],
    ['Renekton', 'Renekton'],
    ['Rumble', 'Rumble'],
    ['Sion', 'Sion'],
    // Jungle
    ['Graves', 'Graves'],
    ['JarvanIV', 'Jarvan IV'],
    ['Kindred', 'Kindred'],
    ['LeeSin', 'Lee Sin'],
    ['Lillia', 'Lillia'],
    ['Maokai', 'Maokai'],
    ['MonkeyKing', 'Wukong'],
    ['Nidalee', 'Nidalee'],
    ['Nocturne', 'Nocturne'],
    ['Poppy', 'Poppy'],
    ['Sejuani', 'Sejuani'],
    ['Skarner', 'Skarner'],
    ['Vi', 'Vi'],
    ['Viego', 'Viego'],
    ['XinZhao', 'Xin Zhao'],
    // Mid
    ['Ahri', 'Ahri'],
    ['Anivia', 'Anivia'],
    ['AurelionSol', 'Aurelion Sol'],
    ['Azir', 'Azir'],
    ['Hwei', 'Hwei'],
    ['Leblanc', 'LeBlanc'],
    ['Lissandra', 'Lissandra'],
    ['Orianna', 'Orianna'],
    ['Ryze', 'Ryze'],
    ['Sylas', 'Sylas'],
    ['Syndra', 'Syndra'],
    ['Taliyah', 'Taliyah'],
    ['Viktor', 'Viktor'],
    ['Zoe', 'Zoe'],
    // Bot
    ['Aphelios', 'Aphelios'],
    ['Ashe', 'Ashe'],
    ['Caitlyn', 'Caitlyn'],
    ['Ezreal', 'Ezreal'],
    ['Jhin', 'Jhin'],
    ['Jinx', 'Jinx'],
    ['Kaisa', "Kai'Sa"],
    ['Kalista', 'Kalista'],
    ['Lucian', 'Lucian'],
    ['MissFortune', 'Miss Fortune'],
    ['Sivir', 'Sivir'],
    ['Varus', 'Varus'],
    ['Xayah', 'Xayah'],
    ['Zeri', 'Zeri'],
    // Support
    ['Alistar', 'Alistar'],
    ['Bard', 'Bard'],
    ['Braum', 'Braum'],
    ['Janna', 'Janna'],
    ['Karma', 'Karma'],
    ['Leona', 'Leona'],
    ['Lulu', 'Lulu'],
    ['Milio', 'Milio'],
    ['Nami', 'Nami'],
    ['Nautilus', 'Nautilus'],
    ['Rakan', 'Rakan'],
    ['Rell', 'Rell'],
    ['Renata', 'Renata Glasc'],
    ['Thresh', 'Thresh'],
  ]

function makeSampleCatalog(): Champion[] {
  return SAMPLE_CHAMPION_PAIRS.map(([id, name]) => ({
    id,
    name,
    iconUrl: `https://example.test/img/${id}.png`,
    tags: ['Fighter'],
  }))
}

const SAMPLE_FILES = [
  { name: 'series.csv', text: seriesCsv },
  { name: 'games.csv', text: gamesCsv },
  { name: 'rosters.csv', text: rostersCsv },
  { name: 'draft_actions.csv', text: draftActionsCsv },
] as const

describe('samples CSV pack', () => {
  it('generator is deterministic and matches the committed CSV files byte-for-byte', () => {
    const first = generateSampleTables()
    const second = generateSampleTables()

    expect(first.totalByteSize).toBeLessThan(1_000_000)
    expect(first.gamesValidated).toBeGreaterThan(0)
    expect(first.gamesPassed).toBe(first.gamesValidated)
    expect(first.gamesByRowCount[19]).toBeGreaterThanOrEqual(1)
    expect(second.files).toEqual(first.files)

    const committedByName = new Map(SAMPLE_FILES.map((f) => [f.name, f.text]))
    for (const generated of first.files) {
      expect(committedByName.get(generated.fileName)).toBe(generated.csvText)
    }
  })

  it('passes extractDraftActions validator on every finished game, including the skipped-ban game', () => {
    const gamesTable = parseCsvTable(gamesCsv)
    const rostersTable = parseCsvTable(rostersCsv)
    const draftTable = parseCsvTable(draftActionsCsv)

    const gameIdByKey = new Map<string, { seriesId: string; gameId: string }>()
    for (const row of gamesTable.rows) {
      if ((row.finished ?? '').trim().toLowerCase() !== 'true') continue
      const seriesId = (row.series_id ?? '').trim()
      const gameNumber = (row.game_number ?? '').trim()
      const gameId = (row.game_id ?? '').trim()
      gameIdByKey.set(`${seriesId}::${gameNumber}`, { seriesId, gameId })
    }

    const rosterPicksByGameId = new Map<string, Map<string, string[]>>()
    for (const row of rostersTable.rows) {
      if ((row.participation_status ?? '').trim().toLowerCase() !== 'active') {
        continue
      }
      const key = `${(row.series_id ?? '').trim()}::${(row.game_number ?? '').trim()}`
      const meta = gameIdByKey.get(key)
      expect(meta).toBeDefined()
      if (meta === undefined) continue

      const teamId = (row.team_id ?? '').trim()
      const champion = normalizeChampionName((row.character_name ?? '').trim())
      let byTeam = rosterPicksByGameId.get(meta.gameId)
      if (byTeam === undefined) {
        byTeam = new Map<string, string[]>()
        rosterPicksByGameId.set(meta.gameId, byTeam)
      }
      const list = byTeam.get(teamId) ?? []
      list.push(champion)
      byTeam.set(teamId, list)
    }

    const actionsByGameId = new Map<string, Map<number, ExtractedDraftAction>>()
    for (const row of draftTable.rows) {
      const seriesId = (row.series_id ?? '').trim()
      const gameId = (row.game_id ?? '').trim()
      const sequence = Number((row.sequence ?? '').trim())
      const teamId = (row.team_id ?? '').trim()
      const action = (row.action ?? '').trim() as DraftActionType
      const champion = (row.champion ?? '').trim()

      let bySeq = actionsByGameId.get(gameId)
      if (bySeq === undefined) {
        bySeq = new Map<number, ExtractedDraftAction>()
        actionsByGameId.set(gameId, bySeq)
      }
      bySeq.set(sequence, {
        seriesId,
        gameId,
        sequence,
        teamId,
        action,
        champion,
      })
    }

    let checked = 0
    let skippedBanGames = 0
    for (const { seriesId, gameId } of gameIdByKey.values()) {
      checked += 1
      const bySeq = actionsByGameId.get(gameId)
      const rosterByTeam = rosterPicksByGameId.get(gameId)
      const validated = validateGameDraftActions(
        seriesId,
        gameId,
        bySeq,
        rosterByTeam,
      )
      expect(validated, `Game ${seriesId}/${gameId} should pass validator`).not.toBeNull()
      if (validated !== null && validated.length === 19) {
        skippedBanGames += 1
        // Confirm picks remain on true turns (7-12 and 17-20) without renumbering.
        const pickTurns = validated
          .filter((entry) => entry.action === 'pick')
          .map((entry) => entry.sequence)
        expect(pickTurns).toEqual([7, 8, 9, 10, 11, 12, 17, 18, 19, 20])
      }
    }

    expect(checked).toBeGreaterThanOrEqual(70)
    expect(skippedBanGames).toBeGreaterThanOrEqual(1)
  })

  it('imports all series, ignores the benched row, preserves the unfinished game, and forks the Bo5 at game 3 with 30 locks', () => {
    expect(hasDraftActionsTable(SAMPLE_FILES)).toBe(true)

    const imported = importSeriesFromCsvFiles(SAMPLE_FILES)
    expect(imported.ok).toBe(true)
    if (!imported.ok) {
      return
    }

    expect(imported.value.length).toBeGreaterThanOrEqual(20)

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

    // Unfinished game is preserved.
    expect(unfinished.validGameCount).toBe(1)
    expect(unfinished.games).toHaveLength(2)
    expect(unfinished.games[1]?.finished).toBe(false)
    expect(unfinished.games[1]?.winnerTeamId).toBeNull()
  })

  it('exercises every scouting feature in TeamTendenciesPanel and PoolsView', () => {
    const imported = importSeriesFromCsvFiles(SAMPLE_FILES)
    expect(imported.ok).toBe(true)
    if (!imported.ok) {
      return
    }

    const allSeries = imported.value
    const catalog = makeSampleCatalog()
    const championsById = new Map(catalog.map((champ) => [champ.id, champ]))
    const resolver = createChampionNameResolver(catalog)

    const bo5 = allSeries.find((series) => series.id === 'sample-bo5-01')!
    const lowSeries = allSeries.find((series) => series.id === 'sample-low-01')!
    expect(bo5).toBeDefined()
    expect(lowSeries).toBeDefined()

    // 1. Patches include 14.8, 14.9, 14.10, 14.11 (4 numeric patches).
    const patches = new Set(
      allSeries.flatMap((series) =>
        series.games.map((g) => g.patch).filter((p): p is string => Boolean(p)),
      ),
    )
    expect(patches).toEqual(new Set(['14.8', '14.9', '14.10', '14.11']))

    // 2. Player roles infer cleanly and Jayce is flexed across Top and Mid for Cinder Hawks.
    const inferredRoles = inferPlayerRoles(allSeries, {
      resolver,
      championsById,
    })
    expect(inferredRoles.get('900001')).toBe('Top')
    expect(inferredRoles.get('900003')).toBe('Mid')

    const bo5Cutoff = getSeriesCutoffMs(bo5)!
    const chStartingPlayers = getStartingPlayerIdsForTeam(bo5, 'team-ch')

    const chAll = aggregateTeamTendencies(allSeries, 'team-ch', bo5Cutoff, {
      resolver,
      championsById,
      playerRoles: inferredRoles,
    })
    const chCurrentRoster = aggregateTeamTendencies(
      allSeries,
      'team-ch',
      bo5Cutoff,
      {
        resolver,
        championsById,
        playerRoles: inferredRoles,
        currentRosterOnly: true,
        startingPlayerIds: chStartingPlayers,
      },
    )

    // Cinder Hawks has 20+ games before Finals and roster change reduces game count.
    expect(chAll.gameCount).toBeGreaterThanOrEqual(20)
    expect(chCurrentRoster.gameCount).toBeLessThan(chAll.gameCount)
    expect(chCurrentRoster.gameCount).toBeGreaterThan(0)

    // Flex champion (Jayce) has both Top and Mid inferred roles.
    const jayceRow = chAll.rows.find((row) => row.championId === 'Jayce')
    expect(jayceRow).toBeDefined()
    expect(jayceRow?.roleSource).toBe('inferred')
    expect(jayceRow?.roles).toEqual(['Top', 'Mid'])

    // Multiple champions with 5+ games produce both positive and negative vs-team deltas.
    const deltas = chAll.rows
      .map((row) =>
        getVsTeamDelta(row.games, row.wins, chAll.gameCount, chAll.teamWins),
      )
      .filter((delta) => delta !== null)
    expect(deltas.some((delta) => delta.kind === 'positive')).toBe(true)
    expect(deltas.some((delta) => delta.kind === 'negative')).toBe(true)

    // Ban lists are non-empty, including a ban-only champion (Skarner) never picked by Cinder Hawks.
    expect(chAll.theirBans.length).toBeGreaterThan(0)
    expect(chAll.bannedAgainstThem.length).toBeGreaterThan(0)
    expect(chAll.theirBans.some((b) => b.championId === 'Skarner')).toBe(true)
    expect(chAll.rows.some((r) => r.championId === 'Skarner')).toBe(false)

    // 3. TeamTendenciesPanel renders rows for BOTH teams of sample-bo5-01,
    //    shows "Flex" for Jayce, shows non-empty ban sections, and updates count for Current roster only.
    const bo5Team1Html = renderToStaticMarkup(
      createElement(TeamTendenciesPanel, {
        series: bo5,
        allSeries,
        hasDraftActions: true,
        championsById,
        resolver,
        initialActiveTeam: 'team1',
        initialVisiblePickCount: 50,
        initialExpandedBanSectionKeys: ['team-ch:their', 'team-ch:against'],
      }),
    )
    expect(bo5Team1Html).toContain('Cinder Hawks')
    expect(bo5Team1Html).toContain('Jayce')
    expect(bo5Team1Html).toContain('Flex')
    expect(bo5Team1Html).toContain('Their bans')
    expect(bo5Team1Html).toContain('Banned against them')
    expect(bo5Team1Html).toContain('Skarner')
    expect(bo5Team1Html).not.toContain('Low sample')
    expect(bo5Team1Html).toContain(`Based on ${chAll.gameCount} games`)

    const bo5Team1CurrentHtml = renderToStaticMarkup(
      createElement(TeamTendenciesPanel, {
        series: bo5,
        allSeries,
        hasDraftActions: true,
        championsById,
        resolver,
        initialActiveTeam: 'team1',
        initialCurrentRosterOnly: true,
      }),
    )
    expect(bo5Team1CurrentHtml).toContain(
      `Based on ${chCurrentRoster.gameCount} games`,
    )

    const bo5Team2Html = renderToStaticMarkup(
      createElement(TeamTendenciesPanel, {
        series: bo5,
        allSeries,
        hasDraftActions: true,
        championsById,
        resolver,
        initialActiveTeam: 'team2',
        initialExpandedBanSectionKeys: ['team-gh:their', 'team-gh:against'],
      }),
    )
    expect(bo5Team2Html).toContain('Glass Harbor')
    expect(bo5Team2Html).toContain('Gnar')
    expect(bo5Team2Html).toContain('Their bans')
    expect(bo5Team2Html).toContain('Banned against them')

    // 4. Small team (Amber Crest, < 20 games) shows the "Low sample" tag in TeamTendenciesPanel.
    const lowTeam2Html = renderToStaticMarkup(
      createElement(TeamTendenciesPanel, {
        series: lowSeries,
        allSeries,
        hasDraftActions: true,
        championsById,
        resolver,
        initialActiveTeam: 'team2',
      }),
    )
    expect(lowTeam2Html).toContain('Amber Crest')
    expect(lowTeam2Html).toContain('Low sample')

    // 5. PoolsView renders at least one Opp tag when a team's pool contains an opponent's 3+ game champion.
    const forkResult = buildForkedSeries(bo5, resolver, 2, 5)
    expect(forkResult.ok).toBe(true)
    if (!forkResult.ok) return

    const scoutingContext = buildSeriesScoutingContext({
      allSeries,
      hasDraftActions: true,
      linkedTeamIds: { team1: 'team-ch', team2: 'team-gh' },
      forkedImportedSeries: bo5,
      resolver,
      championsById,
    })

    const oppGamesForTeam1 = getOpponentGamesByChampionId(
      scoutingContext,
      'team1',
      DEFAULT_SCOUTING_FILTER,
      championsById,
    )
    expect(oppGamesForTeam1.size).toBeGreaterThan(0)

    const [oppChampionId, oppCount] = [...oppGamesForTeam1.entries()][0]!
    const poolState = createInitialPoolState()
    poolState.pools.team1.Top['High Prio'] = [oppChampionId]

    const poolsHtml = renderToStaticMarkup(
      createElement(PoolsView, {
        series: forkResult.value,
        champions: catalog,
        lockGameMap: new Map<string, number>(),
        poolState,
        scoutingContext,
        scoutingFilter: DEFAULT_SCOUTING_FILTER,
        initialActiveTeam: 'team1',
        onPoolAction: () => undefined,
      }),
    )
    expect(poolsHtml).toContain(`Opp ${oppCount}`)
  })
})
