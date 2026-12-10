import type { Game, Series, Team } from '../engine/types'
import { defaultFirstPick } from './draftSlots'
import type { DraftState, FiveSlots } from './draftSlots'

function compactSlots(slots: FiveSlots): string[] {
  return slots.filter((championId): championId is string => championId !== null)
}

function toFiveSlots(championIds: readonly string[] | undefined): FiveSlots {
  return [
    championIds?.[0] ?? null,
    championIds?.[1] ?? null,
    championIds?.[2] ?? null,
    championIds?.[3] ?? null,
    championIds?.[4] ?? null,
  ]
}

export function draftToGame(
  draft: DraftState,
  gameNumber: number,
  winner: Team,
): Game | null {
  const team1Picks = compactSlots(draft.picks.team1)
  const team2Picks = compactSlots(draft.picks.team2)

  if (team1Picks.length !== 5 || team2Picks.length !== 5) {
    return null
  }

  const team1Bans = compactSlots(draft.bans.team1)
  const team2Bans = compactSlots(draft.bans.team2)
  const hasBans = team1Bans.length > 0 || team2Bans.length > 0

  return {
    gameNumber,
    picks: {
      team1: team1Picks,
      team2: team2Picks,
    },
    ...(hasBans
      ? {
          bans: {
            ...(team1Bans.length > 0 ? { team1: team1Bans } : {}),
            ...(team2Bans.length > 0 ? { team2: team2Bans } : {}),
          },
        }
      : {}),
    winner,
  }
}

export function draftFromGame(game: Game, series: Series): DraftState {
  return {
    picks: {
      team1: toFiveSlots(game.picks.team1),
      team2: toFiveSlots(game.picks.team2),
    },
    bans: {
      team1: toFiveSlots(game.bans?.team1),
      team2: toFiveSlots(game.bans?.team2),
    },
    firstPick: defaultFirstPick(series, game.gameNumber),
    selectedSlot: null,
  }
}
