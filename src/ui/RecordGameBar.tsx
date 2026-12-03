import { useId } from 'react'
import type { Team } from '../engine/types'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { ExtendedFab } from './ExtendedFab'
import { Icon } from './Icon'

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
  const legendId = `${groupId}-legend`
  const radioName = `${groupId}-winner`

  const canRecord = allPicksFilled && selectedWinner !== null
  const disabledReason = !allPicksFilled
    ? 'Fill all 10 picks'
    : selectedWinner === null
      ? 'Choose the winner'
      : null

  return (
    <div className="flex flex-col gap-4 rounded-medium border border-outline-variant bg-surface-container-high p-4 medium:flex-row medium:items-center medium:justify-between">
      <div className="min-w-0">
        <p
          id={legendId}
          className="text-label-small font-medium tracking-wider text-on-surface-variant uppercase"
        >
          Game {gameNumber} winner
        </p>
        <div className="mt-1.5">
          <ConnectedButtonGroup
            name={radioName}
            ariaLabelledBy={legendId}
            options={[
              { value: 'team1', label: teamNames.team1, accent: 'team1' },
              { value: 'team2', label: teamNames.team2, accent: 'team2' },
            ]}
            value={selectedWinner}
            onChange={onSelectWinner}
          />
        </div>
      </div>

      <ExtendedFab
        leadingIcon={<Icon name="check" size={24} />}
        disabled={!canRecord}
        disabledReason={disabledReason}
        onDisabledClick={onDisabledRecordClick}
        onClick={onRecord}
        viewTransitionName="record-game-fab"
      >
        Record Game {gameNumber}
      </ExtendedFab>
    </div>
  )
}
