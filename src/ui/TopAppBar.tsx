import type { Series } from '../engine/types'
import { Button } from './Button'
import { WarningIcon } from './DraftIcons'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { TeamMarker } from './TeamMarker'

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
    <div className="bg-surface">
      <div className="mx-auto w-full max-w-6xl px-4 medium:px-6">
        <header className="flex min-h-16 items-center justify-between gap-2 py-2">
          <h1
            tabIndex={-1}
            className="min-w-0 flex-1 truncate text-title-large text-on-surface focus:outline-none"
          >
            Fearless Draft Planner
          </h1>

          {hasSeries && (
            <div className="flex shrink-0 items-center gap-1">
              {series.games.length > 0 && (
                <>
                  <span className="medium:hidden">
                    <IconButton
                      icon="undo"
                      label="Undo last game"
                      title="Undo last game"
                      onClick={onUndoLastGame}
                      className="min-h-12 min-w-12"
                    />
                  </span>
                  <span className="hidden medium:inline-flex">
                    <Button
                      variant="text"
                      leadingIcon={<Icon name="undo" size={18} />}
                      onClick={onUndoLastGame}
                    >
                      Undo last game
                    </Button>
                  </span>
                </>
              )}

              <span className="medium:hidden">
                <IconButton
                  icon="restart_alt"
                  label="Start over"
                  title="Start over"
                  onClick={onStartOver}
                  className="min-h-12 min-w-12"
                />
              </span>
              <span className="hidden medium:inline-flex">
                <Button
                  variant="text"
                  leadingIcon={<Icon name="restart_alt" size={18} />}
                  onClick={onStartOver}
                >
                  Start over
                </Button>
              </span>
            </div>
          )}
        </header>

        {hasSeries && (
          <div className="min-w-0 pb-2.5">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <div
                title={series.team1Name}
                className="flex min-w-0 items-center gap-2 text-team1"
              >
                <TeamMarker team="team1" />
                <span className="min-w-0 truncate text-body-medium">
                  {series.team1Name}
                </span>
              </div>

              <span className="shrink-0 whitespace-nowrap rounded-small bg-surface-container-high px-2 py-0.5 text-label-large text-on-surface tabular-nums">
                {wins.team1} – {wins.team2}
              </span>

              <div
                title={series.team2Name}
                className="flex min-w-0 items-center gap-2 text-team2"
              >
                <TeamMarker team="team2" />
                <span className="min-w-0 truncate text-body-medium">
                  {series.team2Name}
                </span>
              </div>
            </div>

            <p className="mt-1 whitespace-nowrap text-label-small text-on-surface-variant">
              Bo{series.bestOf} ·{' '}
              {seriesOver ? 'Final' : `Game ${series.games.length + 1}`}
            </p>

            {isImported && (
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-small border border-outline-variant bg-tertiary-container px-2.5 py-0.5 text-label-medium text-on-tertiary-container">
                  <WarningIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0">
                    Imported series: not saved, reload clears it
                  </span>
                </span>
                {importSourceLabel !== null && importSourceLabel.length > 0 && (
                  <span className="min-w-0 rounded-small border border-outline-variant bg-surface-container-high px-2.5 py-0.5 text-label-medium text-on-surface-variant">
                    {importSourceLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
