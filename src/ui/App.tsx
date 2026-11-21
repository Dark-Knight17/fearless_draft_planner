import { useState } from 'react'
import {
  createSeries,
  getWins,
  isSeriesOver,
  undoLastGame,
} from '../engine/rules'
import type { BestOf, Series } from '../engine/types'
import { DraftBoard } from './DraftBoard'
import { SeriesSetup } from './SeriesSetup'
import { SeriesStatusSection } from './SeriesStatusSection'
import { draftFromGame } from './draftConversion'
import type { DraftState } from './draftSlots'
import { useChampionCatalog } from './useChampionCatalog'

export function App() {
  const catalogState = useChampionCatalog()
  const [series, setSeries] = useState<Series | null>(null)
  const [restoredDraft, setRestoredDraft] = useState<DraftState | null>(null)
  const [statusAnnouncement, setStatusAnnouncement] = useState<string | null>(
    null,
  )

  function handleStartSeries(
    bestOf: BestOf,
    team1Name: string,
    team2Name: string,
  ) {
    setSeries(createSeries(bestOf, team1Name, team2Name))
    setRestoredDraft(null)
    setStatusAnnouncement(null)
  }

  function handleStartOver() {
    setSeries(null)
    setRestoredDraft(null)
    setStatusAnnouncement(null)
  }

  function handleRecordGame(nextSeries: Series, announcement: string) {
    setSeries(nextSeries)
    setRestoredDraft(null)
    setStatusAnnouncement(announcement)
  }

  function handleUndoLastGame() {
    if (series === null || series.games.length === 0) {
      return
    }

    const removedGame = series.games[series.games.length - 1]
    if (removedGame === undefined) {
      return
    }

    setRestoredDraft(draftFromGame(removedGame))
    setSeries(undoLastGame(series))
    setStatusAnnouncement(null)
  }

  const wins = series === null ? null : getWins(series)
  const seriesOver = series === null ? false : isSeriesOver(series)

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {series === null || wins === null ? (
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
                    <span className="rounded-md bg-slate-800/90 px-2 py-0.5 text-base font-bold text-slate-100 tabular-nums">
                      {wins.team1} - {wins.team2}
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
                    Bo{series.bestOf} ·{' '}
                    {seriesOver ? 'Final' : `Game ${series.games.length + 1}`}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                {series.games.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoLastGame}
                    className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
                  >
                    Undo last game
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStartOver}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
                >
                  Start over
                </button>
              </div>
            </header>

            <SeriesStatusSection
              series={series}
              wins={wins}
              isOver={seriesOver}
              statusAnnouncement={statusAnnouncement}
            />

            {!seriesOver && (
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
                  <DraftBoard
                    key={series.games.length}
                    series={series}
                    champions={catalogState.champions}
                    initialDraft={restoredDraft ?? undefined}
                    initialStatusMessage={statusAnnouncement}
                    onRecordGame={handleRecordGame}
                  />
                )}
              </section>
            )}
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
