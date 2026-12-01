import { useId, useState } from 'react'
import type { BestOf } from '../engine/types'
import { Button } from './Button'
import { Card } from './Card'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { TextField } from './TextField'

export interface SeriesSetupProps {
  onStartSeries: (
    bestOf: BestOf,
    team1Name: string,
    team2Name: string,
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

export function SeriesSetup({ onStartSeries, onStartDemo }: SeriesSetupProps) {
  const formatId = useId()
  const formatLegendId = `${formatId}-legend`
  const formatRadioName = `${formatId}-best-of`
  const [bestOf, setBestOf] = useState<BestOf>(3)
  const [team1Input, setTeam1Input] = useState('Team 1')
  const [team2Input, setTeam2Input] = useState('Team 2')
  const selectedFormat = BEST_OF_OPTIONS.find(
    (option) => option.value === bestOf,
  )

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const resolvedTeam1 = team1Input.trim() || 'Team 1'
    const resolvedTeam2 = team2Input.trim() || 'Team 2'
    onStartSeries(bestOf, resolvedTeam1, resolvedTeam2)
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
          <TextField
            label="Team 1 name"
            value={team1Input}
            onChange={setTeam1Input}
            placeholder="Team 1"
            maxLength={40}
          />

          <TextField
            label="Team 2 name"
            value={team2Input}
            onChange={setTeam2Input}
            placeholder="Team 2"
            maxLength={40}
          />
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
