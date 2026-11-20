import type { Team } from '../engine/types'

export interface DraftUsage {
  picks: Record<Team, readonly (string | null)[]>
  bans: Record<Team, readonly (string | null)[]>
}

export type ChampionStatus =
  | { kind: 'available' }
  | { kind: 'picked'; team: Team }
  | { kind: 'banned'; team: Team }
  | { kind: 'locked' }

const TEAMS: readonly Team[] = ['team1', 'team2']

export function getChampionStatus(
  championId: string,
  draftUsage: DraftUsage,
  lockedIds: ReadonlySet<string>,
): ChampionStatus {
  if (lockedIds.has(championId)) {
    return { kind: 'locked' }
  }

  for (const team of TEAMS) {
    if (draftUsage.picks[team].includes(championId)) {
      return { kind: 'picked', team }
    }
  }

  for (const team of TEAMS) {
    if (draftUsage.bans[team].includes(championId)) {
      return { kind: 'banned', team }
    }
  }

  return { kind: 'available' }
}
