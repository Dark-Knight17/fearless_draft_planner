import { useState } from 'react'
import { createSeries, getLockedChampions } from '../engine/rules'
import type { BestOf, Series } from '../engine/types'
import { ChampionGrid } from './ChampionGrid'
import { SeriesSetup } from './SeriesSetup'
import { filterChampions } from './championSearch'
import { createInitialDraftState } from './draftSlots'
import { useChampionCatalog } from './useChampionCatalog'

const EMPTY_DRAFT_STATE = createInitialDraftState()

export function App() {
  const catalogState = useChampionCatalog()
  const [series, setSeries] = useState<Series | null>(null)
  const [query, setQuery] = useState('')

  const filteredChampions =
    catalogState.status === 'ready'
      ? filterChampions(catalogState.champions, query)
      : []

  function handleStartSeries(
    bestOf: BestOf,
    team1Name: string,
    team2Name: string,
  ) {
    setSeries(createSeries(bestOf, team1Name, team2Name))
    setQuery('')
  }

  function handleStartOver() {
    setSeries(null)
    setQuery('')
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {series === null ? (
          <>
            <header className="pt-2 text-center">
              <h1 className="text-3xl font-semibold tracking-tight">
                Fearless Draft Planner
              </h1>
              <p className="mt-2 text-slate-300">
                Plan a League of Legends best-of series with Fearless Draft
                rules.
              </p>
            </header>

            <SeriesSetup onStartSeries={handleStartSeries} />
          </>
        ) : (
          <>
            <header className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Fearless Draft Planner
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-slate-100">
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full bg-emerald-400"
                      />
                      {series.team1Name}
                    </span>
                    <span className="text-sm font-normal text-slate-500">
                      vs
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-300">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full bg-amber-400"
                      />
                      {series.team2Name}
                    </span>
                  </h1>
                  <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                    Bo{series.bestOf} · Game {series.games.length + 1}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartOver}
                className="self-start rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none sm:self-auto"
              >
                Start over
              </button>
            </header>

            <section aria-label="Draft workspace" className="mt-6">
              {catalogState.status === 'loading' && (
                <p
                  role="status"
                  className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300"
                >
                  Loading champion catalog…
                </p>
              )}

              {catalogState.status === 'error' && (
                <div
                  role="alert"
                  className="rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-6 text-center text-slate-200"
                >
                  {catalogState.message}
                </div>
              )}

              {catalogState.status === 'ready' && (
                <>
                  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search champions…"
                      aria-label="Search champions"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none sm:max-w-xs"
                    />
                    <p className="text-sm text-slate-400">
                      {filteredChampions.length}{' '}
                      {filteredChampions.length === 1 ? 'champion' : 'champions'}
                    </p>
                  </div>

                  {filteredChampions.length === 0 ? (
                    <p className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-12 text-center text-slate-300">
                      No champions match &ldquo;{query.trim()}&rdquo;. Try a
                      different name.
                    </p>
                  ) : (
                    <ChampionGrid
                      champions={filteredChampions}
                      draftUsage={EMPTY_DRAFT_STATE}
                      lockedIds={getLockedChampions(series)}
                      selectedTeam={null}
                      teamNames={{
                        team1: series.team1Name,
                        team2: series.team2Name,
                      }}
                      onChampionClick={() => {}}
                    />
                  )}
                </>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-900 px-4 py-6 text-center text-xs text-slate-500 sm:px-6">
        <p className="mx-auto max-w-3xl">
          Fearless Draft Planner isn't endorsed by Riot Games and doesn't
          reflect the views or opinions of Riot Games or anyone officially
          involved in producing or managing Riot Games properties. Riot Games,
          and all associated properties are trademarks or registered trademarks
          of Riot Games, Inc.
        </p>
      </footer>
    </div>
  )
}
