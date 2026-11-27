import type { Series } from '../engine/types'
import { WarningIcon } from './DraftIcons'

interface TopAppBarProps {
  series: Series | null
  wins: { team1: number; team2: number } | null
  seriesOver: boolean
  importSourceLabel: string | null
  isImported: boolean
  onUndoLastGame: () => void
  onStartOver: () => void
}

export function TopAppBar({
  series,
  wins,
  seriesOver,
  importSourceLabel,
  isImported,
  onUndoLastGame,
  onStartOver,
}: TopAppBarProps) {
  const hasSeries = series !== null && wins !== null

  return (
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2.5 py-2.5">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-title-large text-on-surface">
          Fearless Draft Planner
        </h1>

        {hasSeries && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <p className="flex min-w-0 flex-wrap items-center gap-2 text-title-medium text-on-surface">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-team1">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-team1"
                />
                <span className="truncate">{series.team1Name}</span>
              </span>
              <span className="rounded-small bg-surface-container-high px-2 py-0.5 text-label-large text-on-surface tabular-nums">
                {wins.team1} - {wins.team2}
              </span>
              <span className="inline-flex min-w-0 items-center gap-1.5 text-team2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-team2"
                />
                <span className="truncate">{series.team2Name}</span>
              </span>
            </p>

            <span className="rounded-full border border-outline-variant bg-surface-container-high px-2.5 py-0.5 text-label-medium text-on-surface-variant">
              Bo{series.bestOf} ·{' '}
              {seriesOver ? 'Final' : `Game ${series.games.length + 1}`}
            </span>

            {isImported && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-small border border-outline-variant bg-tertiary-container px-2.5 py-0.5 text-label-medium text-on-tertiary-container">
                  <WarningIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Imported series: not saved, reload clears it</span>
                </span>
                {importSourceLabel !== null && importSourceLabel.length > 0 && (
                  <span className="rounded-small border border-outline-variant bg-surface-container-high px-2.5 py-0.5 text-label-medium text-on-surface-variant">
                    {importSourceLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {hasSeries && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {series.games.length > 0 && (
            <button
              type="button"
              onClick={onUndoLastGame}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
            >
              Undo last game
            </button>
          )}

          <button
            type="button"
            onClick={onStartOver}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
          >
            Start over
          </button>
        </div>
      )}
    </header>
  )
}
