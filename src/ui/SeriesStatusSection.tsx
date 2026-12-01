import type { Series, Team } from '../engine/types'
import { Card } from './Card'
import { TeamMarker } from './TeamMarker'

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

  return (
    <section aria-label="Series progress" className="mt-4 space-y-4">
      {series.games.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-medium border border-outline-variant bg-surface-container px-4 py-2.5">
          <span className="text-label-small font-medium tracking-wider text-on-surface-variant uppercase">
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
                  className={`inline-flex items-center gap-1.5 rounded-small border px-2.5 py-1 text-label-small font-medium ${
                    isTeam1Winner
                      ? 'border-team1-container bg-team1-container text-on-team1-container'
                      : 'border-team2-container bg-team2-container text-on-team2-container'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      isTeam1Winner ? 'bg-team1' : 'bg-team2'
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
        <Card
          variant="filled"
          className="bg-primary-container text-on-primary-container p-6 text-center"
        >
          <div role="status" aria-live="polite">
            <p className="text-label-small tracking-wider uppercase">
              Series complete
            </p>
            <h2 className="mt-2 flex items-center justify-center gap-2.5 text-headline-small">
              <TeamMarker team={winningTeam} />
              <span>
                {teamNames[winningTeam]} wins the series {wins[winningTeam]}-
                {wins[losingTeam]}
              </span>
            </h2>
            <p className="mt-2 text-body-medium">
              {statusAnnouncement ??
                `All games for this Bo${series.bestOf} series are complete.`}
            </p>
          </div>
        </Card>
      )}
    </section>
  )
}
