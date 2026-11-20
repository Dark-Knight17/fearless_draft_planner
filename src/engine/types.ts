export type Team = 'team1' | 'team2'

export type BestOf = 1 | 3 | 5

export interface Game {
  gameNumber: number
  picks: Record<Team, string[]>
  bans?: Partial<Record<Team, string[]>>
  winner: Team
}

export interface Series {
  bestOf: BestOf
  team1Name: string
  team2Name: string
  games: Game[]
}

export type EngineError =
  | { code: 'ChampionLocked'; championId: string }
  | { code: 'DuplicateInGame'; championId: string }
  | { code: 'WrongPickCount'; team: Team }
  | { code: 'WrongBanCount'; team: Team }
  | { code: 'WrongGameNumber' }
  | { code: 'SeriesOver' }
  | { code: 'InvalidSeries' }

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: EngineError }