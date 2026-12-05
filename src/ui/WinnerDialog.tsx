import { useRef, useState } from 'react'
import type { Team } from '../engine/types'
import { Button } from './Button'
import { DialogShell } from './DialogShell'
import { RecordGameBar } from './RecordGameBar'
import { TeamMarker } from './TeamMarker'
import { acceptWinnerChoice } from './winnerChoice'

export interface WinnerDialogProps {
  gameNumber: number
  teamNames: Record<Team, string>
  allPicksFilled: boolean
  onRecord: (winner: Team) => void
  onDisabledRecordClick?: (reason: string) => void
}

export function WinnerDialog({
  gameNumber,
  teamNames,
  allPicksFilled,
  onRecord,
  onDisabledRecordClick,
}: WinnerDialogProps) {
  const [open, setOpen] = useState(false)
  const acceptedChoiceRef = useRef(false)
  const closeDialogRef = useRef<(() => void) | null>(null)

  function openDialog() {
    acceptedChoiceRef.current = false
    setOpen(true)
  }

  function handleWinnerChoice(team: Team) {
    const acceptedChoice = acceptWinnerChoice(
      open,
      acceptedChoiceRef.current,
      team,
    )
    const closeDialog = closeDialogRef.current
    if (acceptedChoice === null || closeDialog === null) return

    acceptedChoiceRef.current = true
    closeDialog()
    onRecord(acceptedChoice)
  }

  return (
    <>
      <RecordGameBar
        gameNumber={gameNumber}
        allPicksFilled={allPicksFilled}
        onRecord={openDialog}
        onDisabledRecordClick={onDisabledRecordClick}
      />
      <DialogShell
        open={open}
        title={`Who won Game ${gameNumber}?`}
        body="Choose the winning team to record the game. You can undo it afterwards."
        onClose={() => setOpen(false)}
        closeDialogRef={closeDialogRef}
      >
        <div className="mt-6 flex flex-col gap-3">
          <Button
            variant="tonal"
            accent="team1"
            className="w-full justify-start"
            onClick={() => handleWinnerChoice('team1')}
          >
            <TeamMarker team="team1" />
            <span>{teamNames.team1} won</span>
          </Button>
          <Button
            variant="tonal"
            accent="team2"
            className="w-full justify-start"
            onClick={() => handleWinnerChoice('team2')}
          >
            <TeamMarker team="team2" />
            <span>{teamNames.team2} won</span>
          </Button>
          <div className="flex justify-end">
            <Button
              variant="text"
              data-dialog-initial-focus
              onClick={() => closeDialogRef.current?.()}
            >
              Cancel
            </Button>
          </div>
        </div>
      </DialogShell>
    </>
  )
}