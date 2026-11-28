import { useId, useState } from 'react'
import type { BestOf } from '../engine/types'
import { Button } from './Button'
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
    <section
      aria-labelledby="series-setup-heading"
      className="mx-auto mt-10 max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl shadow-black/30 medium:p-8"
    >
      <h2
        id="series-setup-heading"
        className="text-lg font-semibold text-slate-100"
      >
        Configure series
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Choose the series length and enter both team names to open the draft
        board.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <div>
          <p
            id={formatLegendId}
            className="text-sm font-medium text-slate-200"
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
            className="mt-2 text-xs text-slate-400 medium:text-right"
          >
            Loads an invented Bo5, 1-1, with pools filled in.
          </p>
        </div>
      </form>
    </section>
  )
}
