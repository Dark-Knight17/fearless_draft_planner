import { useId } from 'react'
import type { Team } from '../engine/types'
import { CheckIcon } from './DraftIcons'
import { ExtendedFab } from './ExtendedFab'

export interface RecordGameBarProps {
  gameNumber: number
  teamNames: Record<Team, string>
  allPicksFilled: boolean
  selectedWinner: Team | null
  onSelectWinner: (winner: Team) => void
  onRecord: () => void
  onDisabledRecordClick?: (reason: string) => void
}

export function RecordGameBar({
  gameNumber,
  teamNames,
  allPicksFilled,
  selectedWinner,
  onSelectWinner,
  onRecord,
  onDisabledRecordClick,
}: RecordGameBarProps) {
  const groupId = useId()
  const radioName = `${groupId}-winner`

  const canRecord = allPicksFilled && selectedWinner !== null
  const disabledReason = !allPicksFilled
    ? 'Fill all 10 picks'
    : selectedWinner === null
      ? 'Choose the winner'
      : null

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 medium:flex-row medium:items-center medium:justify-between">
      <fieldset className="min-w-0">
        <legend className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          Game {gameNumber} winner
        </legend>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-300 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-slate-950 ${
              selectedWinner === 'team1'
                ? 'border-emerald-400 bg-emerald-950/50 text-emerald-200'
                : 'border-slate-700 bg-slate-950/70 text-slate-200 hover:border-emerald-500/60'
            }`}
          >
            <input
              type="radio"
              name={radioName}
              value="team1"
              checked={selectedWinner === 'team1'}
              onChange={() => onSelectWinner('team1')}
              className="h-4 w-4 accent-emerald-400 focus:outline-none"
            />
            <span>{teamNames.team1}</span>
          </label>

          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber-300 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-slate-950 ${
              selectedWinner === 'team2'
                ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                : 'border-slate-700 bg-slate-950/70 text-slate-200 hover:border-amber-500/60'
            }`}
          >
            <input
              type="radio"
              name={radioName}
              value="team2"
              checked={selectedWinner === 'team2'}
              onChange={() => onSelectWinner('team2')}
              className="h-4 w-4 accent-amber-400 focus:outline-none"
            />
            <span>{teamNames.team2}</span>
          </label>
        </div>
      </fieldset>

      <ExtendedFab
        leadingIcon={<CheckIcon className="h-6 w-6" />}
        disabled={!canRecord}
        disabledReason={disabledReason}
        onDisabledClick={onDisabledRecordClick}
        onClick={onRecord}
      >
        Record Game {gameNumber}
      </ExtendedFab>
    </div>
  )
}
