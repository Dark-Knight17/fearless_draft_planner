import type { Series, Team } from '../engine/types'

export interface SeriesStatusSectionProps {
  series: Series
  wins: Record<Team, number>
  isOver: boolean
  statusAnnouncement?: string | null
}

export function SeriesStatusSection({
  series,
  wins,
  isOver,
  statusAnnouncement = null,
}: SeriesStatusSectionProps) {
  if (series.games.length === 0 && !isOver) {
    return null
  }

  const teamNames: Record<Team, string> = {
    team1: series.team1Name,
    team2: series.team2Name,
  }

  const winningTeam: Team = wins.team1 >= wins.team2 ? 'team1' : 'team2'
  const losingTeam: Team = winningTeam === 'team1' ? 'team2' : 'team1'
  const winnerAccentClasses =
    winningTeam === 'team1'
      ? 'border-emerald-500/45 bg-emerald-950/25'
      : 'border-amber-500/45 bg-amber-950/25'
  const winnerHeadingClasses =
    winningTeam === 'team1' ? 'text-emerald-300' : 'text-amber-300'
  const winnerDotClasses =
    winningTeam === 'team1' ? 'bg-emerald-400' : 'bg-amber-400'

  return (
    <section aria-label="Series progress" className="mt-4 space-y-4">
      {series.games.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/90 bg-slate-900/50 px-4 py-2.5">
          <span className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            Recorded
          </span>
          <ol
            aria-label="Recorded games"
            className="flex flex-wrap items-center gap-2"
          >
            {series.games.map((game) => {
              const isTeam1Winner = game.winner === 'team1'
              return (
                <li
                  key={game.gameNumber}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    isTeam1Winner
                      ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                      : 'border-amber-500/35 bg-amber-950/30 text-amber-200'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      isTeam1Winner ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  <span>
                    Game {game.gameNumber}: {teamNames[game.winner]} won
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {isOver && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border p-6 text-center ${winnerAccentClasses}`}
        >
          <p className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
            Series complete
          </p>
          <h2
            className={`mt-2 flex items-center justify-center gap-2.5 text-2xl font-semibold tracking-tight ${winnerHeadingClasses}`}
          >
            <span
              aria-hidden="true"
              className={`h-3 w-3 shrink-0 rounded-full ${winnerDotClasses}`}
            />
            <span>
              {teamNames[winningTeam]} wins the series {wins[winningTeam]}-
              {wins[losingTeam]}
            </span>
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {statusAnnouncement ??
              `All games for this Bo${series.bestOf} series are complete.`}
          </p>
        </div>
      )}
    </section>
  )
}
