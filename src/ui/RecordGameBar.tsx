import { ExtendedFab } from './ExtendedFab'
import { Icon } from './Icon'

export interface RecordGameBarProps {
  gameNumber: number
  allPicksFilled: boolean
  onRecord: () => void
  onDisabledRecordClick?: (reason: string) => void
}

export function RecordGameBar({
  gameNumber,
  allPicksFilled,
  onRecord,
  onDisabledRecordClick,
}: RecordGameBarProps) {
  return (
    <ExtendedFab
      leadingIcon={<Icon name="check" size={24} />}
      disabled={!allPicksFilled}
      disabledReason={allPicksFilled ? null : 'Fill all 10 picks'}
      onDisabledClick={onDisabledRecordClick}
      onClick={onRecord}
      viewTransitionName="record-game-fab"
    >
      Record Game {gameNumber}
    </ExtendedFab>
  )
}
