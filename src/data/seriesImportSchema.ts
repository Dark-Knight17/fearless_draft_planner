export type RequiredTableKind = 'series' | 'games' | 'rosters'

export const REQUIRED_TABLE_KINDS: readonly RequiredTableKind[] = [
  'series',
  'games',
  'rosters',
]

export const REQUIRED_HEADERS: Readonly<
  Record<RequiredTableKind, readonly string[]>
> = {
  series: ['series_id', 'event', 'stage', 'scheduled_start', 'teams'],
  games: [
    'title',
    'series_id',
    'game_number',
    'finished',
    'winner_team_id',
    'team1_id',
    'team1_name',
    'team2_id',
    'team2_name',
  ],
  rosters: [
    'title',
    'series_id',
    'game_number',
    'team_id',
    'team_name',
    'character_name',
    'participation_status',
  ],
}

export const OPTIONAL_HEADERS: Readonly<
  Record<RequiredTableKind, readonly string[]>
> = {
  series: [],
  games: ['patch', 'game_id'],
  rosters: ['player_id'],
}

export const DRAFT_ACTION_HEADERS: readonly string[] = [
  'series_id',
  'game_id',
  'sequence',
  'team_id',
  'action',
  'champion',
]
