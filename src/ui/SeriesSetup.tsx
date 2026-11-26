import { useState } from 'react'
import type { BestOf } from '../engine/types'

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
  const [bestOf, setBestOf] = useState<BestOf>(3)
  const [team1Input, setTeam1Input] = useState('Team 1')
  const [team2Input, setTeam2Input] = useState('Team 2')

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
        <fieldset>
          <legend className="text-sm font-medium text-slate-200">
            Series format
          </legend>
          <div className="mt-2.5 grid grid-cols-3 gap-3">
            {BEST_OF_OPTIONS.map((option) => {
              const isSelected = bestOf === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setBestOf(option.value)}
                  className={`flex flex-col items-center rounded-xl border px-3 py-3 text-center transition focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
                    isSelected
                      ? 'border-slate-200 bg-slate-800 text-slate-50 shadow-sm'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="text-base font-semibold">
                    {option.label}
                  </span>
                  <span className="mt-0.5 text-xs text-slate-400">
                    {option.hint}
                  </span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 medium:grid-cols-2">
          <div>
            <label
              htmlFor="series-team-1"
              className="flex items-center gap-2 text-sm font-medium text-emerald-300"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-emerald-400"
              />
              First team
            </label>
            <input
              id="series-team-1"
              type="text"
              value={team1Input}
              onChange={(event) => setTeam1Input(event.target.value)}
              placeholder="Team 1"
              maxLength={40}
              className="mt-2 w-full rounded-lg border border-emerald-500/40 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/30 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="series-team-2"
              className="flex items-center gap-2 text-sm font-medium text-amber-300"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-amber-400"
              />
              Second team
            </label>
            <input
              id="series-team-2"
              type="text"
              value={team2Input}
              onChange={(event) => setTeam2Input(event.target.value)}
              placeholder="Team 2"
              maxLength={40}
              className="mt-2 w-full rounded-lg border border-amber-500/40 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="grid gap-3 medium:grid-cols-2">
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
            >
              Start series
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              aria-describedby="series-setup-demo-caption"
              className="w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
            >
              Try a demo series
            </button>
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
