import { useId, useState } from 'react'
import {
  normalizeLinkedTeamIds,
  type LinkedTeamIds,
} from '../data/seriesStorage'
import type { ImportedTeamSummary } from '../data/teamDirectory'
import type { BestOf } from '../engine/types'
import { Button } from './Button'
import { Card } from './Card'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { TeamLinkCombobox } from './TeamLinkCombobox'
import { TextField } from './TextField'
import { resolveTeamNameAfterLink } from './teamLinkComboboxState'

export interface SeriesSetupProps {
  teamDirectory?: readonly ImportedTeamSummary[]
  initialLinkedTeamIds?: LinkedTeamIds
  onStartSeries: (
    bestOf: BestOf,
    team1Name: string,
    team2Name: string,
    linkedTeamIds?: LinkedTeamIds,
  ) => void
  onStartDemo: () => void
}

const BEST_OF_OPTIONS: readonly {
  value: BestOf
  label: string
  hint: string
}[] = [
  { value: 1, label: 'Bo1', hint: 'Single game' },
  { value: 3, label: 'Bo3', hint: 'First to 2 wins' },
  { value: 5, label: 'Bo5', hint: 'First to 3 wins' },
]

export function SeriesSetup({
  teamDirectory = [],
  initialLinkedTeamIds,
  onStartSeries,
  onStartDemo,
}: SeriesSetupProps) {
  const formatId = useId()
  const formatLegendId = `${formatId}-legend`
  const formatRadioName = `${formatId}-best-of`
  const [bestOf, setBestOf] = useState<BestOf>(3)
  const [team1Input, setTeam1Input] = useState('Team 1')
  const [team2Input, setTeam2Input] = useState('Team 2')
  const [team1LinkedId, setTeam1LinkedId] = useState<string | null>(
    initialLinkedTeamIds?.team1 ?? null,
  )
  const [team2LinkedId, setTeam2LinkedId] = useState<string | null>(
    initialLinkedTeamIds?.team2 ?? null,
  )
  const dataLoaded = teamDirectory.length > 0
  const selectedFormat = BEST_OF_OPTIONS.find(
    (option) => option.value === bestOf,
  )

  function handleSelectTeam1Link(
    teamId: string | null,
    selectedTeam?: ImportedTeamSummary | null,
  ) {
    setTeam1LinkedId(teamId)
    if (selectedTeam !== undefined && selectedTeam !== null) {
      setTeam1Input((current) =>
        resolveTeamNameAfterLink(current, 'Team 1', selectedTeam.name),
      )
    }
  }

  function handleSelectTeam2Link(
    teamId: string | null,
    selectedTeam?: ImportedTeamSummary | null,
  ) {
    setTeam2LinkedId(teamId)
    if (selectedTeam !== undefined && selectedTeam !== null) {
      setTeam2Input((current) =>
        resolveTeamNameAfterLink(current, 'Team 2', selectedTeam.name),
      )
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const resolvedTeam1 = team1Input.trim() || 'Team 1'
    const resolvedTeam2 = team2Input.trim() || 'Team 2'
    const linkedTeamIds = normalizeLinkedTeamIds({
      team1: team1LinkedId ?? undefined,
      team2: team2LinkedId ?? undefined,
    })
    onStartSeries(bestOf, resolvedTeam1, resolvedTeam2, linkedTeamIds)
  }

  return (
    <Card
      variant="filled"
      heading={{
        id: 'series-setup-heading',
        level: 2,
        children: 'Configure series',
      }}
      className="mx-auto mt-10 max-w-xl medium:p-8"
    >
      <p className="mt-1 text-body-medium text-on-surface-variant">
        Choose the series length and enter both team names to open the draft
        board.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <div>
          <p
            id={formatLegendId}
            className="text-label-large font-medium text-on-surface"
          >
            Series format
          </p>
          <div className="mt-2">
            <ConnectedButtonGroup
              name={formatRadioName}
              ariaLabelledBy={formatLegendId}
              options={BEST_OF_OPTIONS}
              value={bestOf}
              onChange={setBestOf}
            />
          </div>
          {selectedFormat !== undefined && (
            <p className="mt-1 text-body-small text-on-surface-variant">
              {selectedFormat.hint}
            </p>
          )}
        </div>

        <div className="grid gap-4 medium:grid-cols-2">
          <div className="space-y-3">
            <TextField
              label="Team 1 name"
              value={team1Input}
              onChange={setTeam1Input}
              placeholder="Team 1"
              maxLength={40}
            />
            {dataLoaded && (
              <TeamLinkCombobox
                teamSlotLabel="Team 1"
                teams={teamDirectory}
                selectedTeamId={team1LinkedId}
                dataLoaded
                onSelectTeamId={handleSelectTeam1Link}
              />
            )}
          </div>

          <div className="space-y-3">
            <TextField
              label="Team 2 name"
              value={team2Input}
              onChange={setTeam2Input}
              placeholder="Team 2"
              maxLength={40}
            />
            {dataLoaded && (
              <TeamLinkCombobox
                teamSlotLabel="Team 2"
                teams={teamDirectory}
                selectedTeamId={team2LinkedId}
                dataLoaded
                onSelectTeamId={handleSelectTeam2Link}
              />
            )}
          </div>
        </div>

        <div>
          <div className="grid gap-3 medium:grid-cols-2">
            <Button type="submit" variant="filled" className="w-full">
              Start series
            </Button>
            <Button
              variant="tonal"
              onClick={onStartDemo}
              aria-describedby="series-setup-demo-caption"
              className="w-full"
            >
              Try a demo series
            </Button>
          </div>
          <p
            id="series-setup-demo-caption"
            className="mt-2 text-body-small text-on-surface-variant medium:text-right"
          >
            Loads an invented Bo5, 1-1, with pools filled in.
          </p>
        </div>
      </form>
    </Card>
  )
}
