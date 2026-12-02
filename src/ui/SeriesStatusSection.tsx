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
  if (!isOver) {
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
    </section>
  )
}
