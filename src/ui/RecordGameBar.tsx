import { ExtendedFab } from './ExtendedFab'
import { Icon } from './Icon'

export interface RecordGameBarProps {
  gameNumber: number
  allPicksFilled: boolean
  onRecord: () => void
}

export function RecordGameBar({
  gameNumber,
  allPicksFilled,
  onRecord,
}: RecordGameBarProps) {
  if (!allPicksFilled) {
    return null
  }

  return (
    <ExtendedFab
      leadingIcon={<Icon name="check" size={24} />}
      onClick={onRecord}
      viewTransitionName="record-game-fab"
      className="fab-enter"
    >
      Record Game {gameNumber}
    </ExtendedFab>
  )
}
