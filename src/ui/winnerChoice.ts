import type { Team } from '../engine/types'

export function acceptWinnerChoice(
  dialogOpen: boolean,
  alreadyAccepted: boolean,
  choice: Team,
): Team | null {
  return dialogOpen && !alreadyAccepted ? choice : null
}