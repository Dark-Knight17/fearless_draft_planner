import { getWins, isSeriesOver } from '../engine/rules'
import type { EngineError, Series, Team } from '../engine/types'
import type { ChampionStatus } from './championStatus'
import { getTurnInfo } from './draftSlots'
import type { DraftPhase, DraftSlot } from './draftSlots'

export interface FormatEngineErrorOptions {
  teamNames: Record<Team, string>
  resolveChampionName?: (championId: string) => string | undefined
}

export interface FormatChampionClickMessageOptions {
  championName: string
  status: ChampionStatus
  teamNames: Record<Team, string>
  hasSelectedSlot: boolean
  lockedGameNumber?: number
}

export interface FormatDraftSlotMessageOptions {
  teamName: string
  kind: 'pick' | 'ban'
  slotNumber: number
  championName: string | null
}

export interface FormatDraftStatusMessageOptions {
  firstPick: Team
  selectedSlot: DraftSlot | null
  championName: string | null
  teamNames: Record<Team, string>
  hasAnyDraftEntry: boolean
  allPicksFilled: boolean
}

const DRAFT_PHASE_LABELS: Record<DraftPhase, string> = {
  ban1: 'Ban phase 1',
  pick1: 'Pick phase 1',
  ban2: 'Ban phase 2',
  pick2: 'Pick phase 2',
}

export function formatDraftSlotMessage({
  teamName,
  kind,
  slotNumber,
  championName,
}: FormatDraftSlotMessageOptions): string {
  const slotLabel = `${teamName} ${kind} ${slotNumber}`

  return championName === null
    ? `Choose a champion for ${slotLabel}`
    : `Replacing ${championName} in ${slotLabel}. Choose a champion, or clear the slot.`
}

export function formatDraftStatusMessage({
  firstPick,
  selectedSlot,
  championName,
  teamNames,
  hasAnyDraftEntry,
  allPicksFilled,
}: FormatDraftStatusMessageOptions): { caption: string | null; message: string } {
  if (selectedSlot === null) {
    return {
      caption: null,
      message: allPicksFilled
        ? 'All 10 picks are in. Record the game when you are ready.'
        : hasAnyDraftEntry
          ? 'Select a slot to continue'
          : 'Select a slot to begin',
    }
  }

  const { turn, phase } = getTurnInfo(firstPick, selectedSlot)

  return {
    caption: `Turn ${turn} of 20 · ${DRAFT_PHASE_LABELS[phase]}`,
    message: formatDraftSlotMessage({
      teamName: teamNames[selectedSlot.team],
      kind: selectedSlot.kind,
      slotNumber: selectedSlot.index + 1,
      championName,
    }),
  }
}

export function formatChampionClickMessage({
  championName,
  status,
  teamNames,
  hasSelectedSlot,
  lockedGameNumber,
}: FormatChampionClickMessageOptions): string | null {
  switch (status.kind) {
    case 'locked':
      return lockedGameNumber !== undefined
        ? `${championName} is locked for the rest of the series (picked in Game ${lockedGameNumber}).`
        : `${championName} is locked for the rest of the series.`

    case 'picked':
      return `${championName} is already picked by ${teamNames[status.team]} this game`

    case 'banned':
      return `${championName} is already banned by ${teamNames[status.team]} this game`

    case 'available':
      return hasSelectedSlot
        ? null
        : `Select a pick or ban slot before choosing ${championName}`

    default: {
      const exhaustiveCheck: never = status
      return exhaustiveCheck
    }
  }
}

export function formatEngineError(
  error: EngineError,
  options: FormatEngineErrorOptions,
): string {
  switch (error.code) {
    case 'ChampionLocked': {
      const championName =
        options.resolveChampionName?.(error.championId) ?? error.championId
      return `${championName} is locked from an earlier game in this series.`
    }

    case 'DuplicateInGame': {
      const championName =
        options.resolveChampionName?.(error.championId) ?? error.championId
      return `${championName} appears more than once in this game.`
    }

    case 'WrongPickCount':
      return `${options.teamNames[error.team]} must have exactly 5 picks.`

    case 'WrongBanCount':
      return `${options.teamNames[error.team]} cannot have more than 5 bans.`

    case 'WrongGameNumber':
      return 'This game number does not match the next game in the series.'

    case 'SeriesOver':
      return 'Cannot record another game because the series is already over.'

    case 'InvalidSeries':
      return 'The series data is invalid and cannot be updated.'

    default: {
      const exhaustiveCheck: never = error
      return exhaustiveCheck
    }
  }
}

export function formatRecordedGameStatus(
  series: Series,
  gameNumber: number,
): string {
  const wins = getWins(series)

  if (isSeriesOver(series)) {
    const isTeam1Winner = wins.team1 >= wins.team2
    const winnerName = isTeam1Winner ? series.team1Name : series.team2Name
    const winnerScore = isTeam1Winner ? wins.team1 : wins.team2
    const loserScore = isTeam1Winner ? wins.team2 : wins.team1

    return `Game ${gameNumber} recorded. ${winnerName} wins the series ${winnerScore}-${loserScore}.`
  }

  if (wins.team1 === wins.team2) {
    return `Game ${gameNumber} recorded. Series tied ${wins.team1}-${wins.team2}.`
  }

  const isTeam1Leading = wins.team1 > wins.team2
  const leaderName = isTeam1Leading ? series.team1Name : series.team2Name
  const leaderScore = isTeam1Leading ? wins.team1 : wins.team2
  const trailerScore = isTeam1Leading ? wins.team2 : wins.team1

  return `Game ${gameNumber} recorded. ${leaderName} leads ${leaderScore}-${trailerScore}.`
}
