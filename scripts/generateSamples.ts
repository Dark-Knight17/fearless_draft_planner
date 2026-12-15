import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizeChampionName } from '../src/data/championName.ts'
import {
  DRAFT_ACTION_HEADERS,
  OPTIONAL_HEADERS,
  REQUIRED_HEADERS,
} from '../src/data/seriesImportSchema.ts'
import {
  validateGameDraftActions,
  type DraftActionType,
  type ExtractedDraftAction,
} from './extractDraftActions.ts'
import { PROJECT_ROOT, serializeCsvTable } from './trimHostedData.ts'

export const SAMPLE_SEED = 20260412

export interface GeneratedSampleFile {
  fileName: string
  csvText: string
  rowCount: number
  byteSize: number
}

export interface GeneratedSamplesResult {
  files: readonly GeneratedSampleFile[]
  gamesValidated: number
  gamesPassed: number
  gamesByRowCount: Readonly<Record<18 | 19 | 20, number>>
  totalByteSize: number
}

type RoleSlot = 0 | 1 | 2 | 3 | 4 // Top, Jungle, Mid, Bot, Support

interface TeamConfig {
  id: string
  name: string
  /** Player IDs by [Top, Jungle, Mid, Bot, Support] for a given patch. */
  rosterForPatch: (patch: string) => readonly [string, string, string, string, string]
  /** Preferred champions per role (ordered most-frequent first). */
  rolePools: readonly [
    readonly string[],
    readonly string[],
    readonly string[],
    readonly string[],
    readonly string[],
  ]
  /** Champions this team prefers to ban (first entry can be a ban-only target). */
  preferredBans: readonly string[]
  /** Champions opponents frequently ban against this team. */
  bannedAgainstTargets: readonly string[]
  /** Champions this team must never pick (e.g. ban-only target). */
  neverPick?: ReadonlySet<string>
}

interface SeriesPlan {
  id: string
  event: string
  stage: string
  scheduledStart: string
  patch: string
  team1Id: string
  team2Id: string
  /** Winner team ID for each finished game. */
  winners: readonly string[]
  /** Append one unfinished game after the finished games. */
  addUnfinishedGame?: boolean
  /** Add one inactive benched player row on game 1 for team1. */
  addBenchedRow?: { teamId: string; playerId: string }
  /** Skip a specific ban turn (1-6 or 13-16) on a specific 1-based game number. */
  skippedBan?: { gameNumber: number; turn: number }
}

interface TournamentTurnSpec {
  turn: number
  action: DraftActionType
  slot: 'first' | 'second'
}

const TOURNAMENT_DRAFT_TURNS: readonly TournamentTurnSpec[] = [
  { turn: 1, action: 'ban', slot: 'first' },
  { turn: 2, action: 'ban', slot: 'second' },
  { turn: 3, action: 'ban', slot: 'first' },
  { turn: 4, action: 'ban', slot: 'second' },
  { turn: 5, action: 'ban', slot: 'first' },
  { turn: 6, action: 'ban', slot: 'second' },
  { turn: 7, action: 'pick', slot: 'first' },
  { turn: 8, action: 'pick', slot: 'second' },
  { turn: 9, action: 'pick', slot: 'second' },
  { turn: 10, action: 'pick', slot: 'first' },
  { turn: 11, action: 'pick', slot: 'first' },
  { turn: 12, action: 'pick', slot: 'second' },
  { turn: 13, action: 'ban', slot: 'second' },
  { turn: 14, action: 'ban', slot: 'first' },
  { turn: 15, action: 'ban', slot: 'second' },
  { turn: 16, action: 'ban', slot: 'first' },
  { turn: 17, action: 'pick', slot: 'second' },
  { turn: 18, action: 'pick', slot: 'first' },
  { turn: 19, action: 'pick', slot: 'first' },
  { turn: 20, action: 'pick', slot: 'second' },
]

// Pure single-role Data Dragon champions so every starter cleanly infers their true role.
const ROLE_FALLBACK_POOL: readonly [
  readonly string[],
  readonly string[],
  readonly string[],
  readonly string[],
  readonly string[],
] = [
  [
    'Aatrox',
    'Gnar',
    'Renekton',
    'Rumble',
    'Ornn',
    'Jax',
    "K'Sante",
    'Sion',
    'Gwen',
    'Ambessa',
    'Mordekaiser',
    'Darius',
    'Camille',
    'Fiora',
  ],
  [
    'Lee Sin',
    'Vi',
    'Viego',
    'Sejuani',
    'Jarvan IV',
    'Xin Zhao',
    'Nocturne',
    'Wukong',
    'Nidalee',
    'Lillia',
    'Graves',
    'Kindred',
    'Maokai',
    'Poppy',
  ],
  [
    'Ahri',
    'Orianna',
    'Azir',
    'Syndra',
    'Viktor',
    'Sylas',
    'LeBlanc',
    'Ryze',
    'Lissandra',
    'Aurelion Sol',
    'Zoe',
    'Anivia',
    'Hwei',
    'Taliyah',
  ],
  [
    'Jinx',
    "Kai'Sa",
    'Ezreal',
    'Varus',
    'Xayah',
    'Aphelios',
    'Caitlyn',
    'Zeri',
    'Jhin',
    'Kalista',
    'Sivir',
    'Miss Fortune',
    'Ashe',
    'Lucian',
  ],
  [
    'Thresh',
    'Nautilus',
    'Rakan',
    'Alistar',
    'Braum',
    'Leona',
    'Rell',
    'Renata Glasc',
    'Lulu',
    'Nami',
    'Bard',
    'Milio',
    'Janna',
    'Karma',
  ],
]

const BAN_FALLBACK_POOL: readonly string[] = [
  'Skarner',
  'Kalista',
  'Azir',
  'Rumble',
  'Vi',
  'Orianna',
  'Nautilus',
  'Ahri',
  'Renekton',
  "K'Sante",
  'Sejuani',
  'Varus',
  'Xayah',
  'Rakan',
  'Syndra',
  'Alistar',
  'Braum',
  'Gnar',
  'Lee Sin',
  'Viego',
  'Jinx',
  'Ezreal',
  'Leona',
  'Thresh',
]

const TEAMS: Readonly<Record<string, TeamConfig>> = {
  'team-ch': {
    id: 'team-ch',
    name: 'Cinder Hawks',
    // Roster change: 1 swap (Support) entering 14.9, then 2 swaps (Jungle & Bot) entering 14.10.
    // On 14.10/14.11, 14.8 games share only 2 of the 5 current starters (Top 900001 & Mid 900003),
    // so "Current roster only" (3-of-5 rule) cleanly excludes 14.8 games and changes the counts.
    rosterForPatch: (patch) => {
      if (patch === '14.8') {
        return ['900001', '900002', '900003', '900004', '900005']
      }
      if (patch === '14.9') {
        return ['900001', '900002', '900003', '900004', '900006']
      }
      return ['900001', '900007', '900003', '900008', '900006']
    },
    rolePools: [
      ['Rumble', 'Renekton', 'Aatrox', 'Ornn', 'Gnar', 'Jax', "K'Sante", 'Sion'],
      ['Lee Sin', 'Viego', 'Jarvan IV', 'Xin Zhao', 'Sejuani', 'Nocturne', 'Wukong'],
      ['Ahri', 'Sylas', 'Viktor', 'Syndra', 'Orianna', 'LeBlanc', 'Ryze'],
      ["Kai'Sa", 'Jinx', 'Varus', 'Xayah', 'Ezreal', 'Aphelios', 'Zeri'],
      ['Nautilus', 'Thresh', 'Alistar', 'Rell', 'Braum', 'Leona', 'Rakan'],
    ],
    // Skarner is banned heavily by Cinder Hawks and never picked by them.
    preferredBans: ['Skarner', 'Kalista', 'Azir', 'Vi', 'Orianna', 'Rakan', 'Braum', 'Gnar'],
    // Opponents frequently ban Rumble and Ahri against Cinder Hawks.
    bannedAgainstTargets: ['Rumble', 'Ahri', "Kai'Sa", 'Lee Sin', 'Nautilus', 'Jayce'],
    neverPick: new Set(['Skarner', 'Kalista']),
  },
  'team-gh': {
    id: 'team-gh',
    name: 'Glass Harbor',
    rosterForPatch: () => ['900011', '900012', '900013', '900014', '900015'],
    rolePools: [
      ['Gnar', 'Ornn', "K'Sante", 'Aatrox', 'Jax', 'Gwen', 'Ambessa', 'Renekton'],
      ['Vi', 'Sejuani', 'Wukong', 'Xin Zhao', 'Nocturne', 'Jarvan IV', 'Lillia'],
      ['Orianna', 'Azir', 'Syndra', 'Ryze', 'Viktor', 'Lissandra', 'Ahri'],
      ['Ezreal', 'Aphelios', 'Jinx', 'Caitlyn', 'Xayah', 'Varus', 'Jhin'],
      ['Rakan', 'Braum', 'Leona', 'Renata Glasc', 'Nautilus', 'Lulu', 'Thresh'],
    ],
    preferredBans: ['Rumble', 'Ahri', 'Skarner', 'Lee Sin', 'Aatrox', 'Sylas', "Kai'Sa", 'Thresh'],
    bannedAgainstTargets: ['Gnar', 'Vi', 'Orianna', 'Ezreal', 'Rakan', 'Azir'],
    neverPick: new Set(['Skarner']),
  },
  'team-iv': {
    id: 'team-iv',
    name: 'Iron Veil',
    rosterForPatch: () => ['900016', '900017', '900018', '900019', '900020'],
    rolePools: [
      ['Jax', 'Aatrox', 'Gwen', 'Sion', 'Renekton', 'Ornn', 'Mordekaiser'],
      ['Xin Zhao', 'Jarvan IV', 'Viego', 'Nidalee', 'Lee Sin', 'Graves', 'Sejuani'],
      ['Syndra', 'LeBlanc', 'Lissandra', 'Viktor', 'Orianna', 'Sylas', 'Zoe'],
      ['Varus', 'Caitlyn', 'Zeri', 'Jhin', 'Aphelios', 'Sivir', 'Ezreal'],
      ['Leona', 'Alistar', 'Rell', 'Lulu', 'Nami', 'Braum', 'Nautilus'],
    ],
    preferredBans: ['Rumble', 'Vi', 'Azir', 'Skarner', 'Gnar', 'Ahri', 'Rakan', 'Jinx'],
    bannedAgainstTargets: ['Jax', 'Syndra', 'Varus', 'Xin Zhao', 'Leona'],
  },
  'team-sb': {
    id: 'team-sb',
    name: 'Silver Boughs',
    rosterForPatch: () => ['900021', '900022', '900023', '900024', '900025'],
    rolePools: [
      ["K'Sante", 'Ambessa', 'Ornn', 'Sion', 'Gnar', 'Darius', 'Aatrox'],
      ['Sejuani', 'Wukong', 'Lillia', 'Nocturne', 'Vi', 'Jarvan IV', 'Viego'],
      ['Viktor', 'Aurelion Sol', 'Anivia', 'Azir', 'Orianna', 'Ryze', 'Syndra'],
      ['Xayah', 'Sivir', 'Jinx', 'Miss Fortune', "Kai'Sa", 'Varus', 'Jhin'],
      ['Braum', 'Bard', 'Milio', 'Renata Glasc', 'Rakan', 'Thresh', 'Nami'],
    ],
    preferredBans: ['Ahri', 'Rumble', 'Lee Sin', 'Kalista', 'Skarner', 'Vi', 'Jax', 'Caitlyn'],
    bannedAgainstTargets: ["K'Sante", 'Viktor', 'Xayah', 'Sejuani', 'Braum'],
  },
  'team-ac': {
    id: 'team-ac',
    name: 'Amber Crest',
    rosterForPatch: () => ['900026', '900027', '900028', '900029', '900030'],
    rolePools: [
      ['Gwen', 'Renekton', 'Aatrox', 'Ornn', 'Jax', 'Gnar'],
      ['Nocturne', 'Viego', 'Vi', 'Xin Zhao', 'Lee Sin', 'Wukong'],
      ['Sylas', 'Ahri', 'LeBlanc', 'Orianna', 'Zoe', 'Viktor'],
      ['Jhin', 'Jinx', 'Ezreal', 'Varus', "Kai'Sa", 'Caitlyn'],
      ['Rell', 'Thresh', 'Alistar', 'Nautilus', 'Leona', 'Rakan'],
    ],
    preferredBans: ['Rumble', 'Skarner', 'Orianna', 'Gnar', 'Azir', 'Vi', 'Braum', 'Xayah'],
    bannedAgainstTargets: ['Gwen', 'Sylas', 'Jhin', 'Nocturne', 'Rell'],
  },
  'team-ns': {
    id: 'team-ns',
    name: 'Northwind Spire',
    rosterForPatch: () => ['900031', '900032', '900033', '900034', '900035'],
    rolePools: [
      ['Sion', 'Mordekaiser', 'Ornn', 'Aatrox', 'Renekton', "K'Sante"],
      ['Nidalee', 'Graves', 'Jarvan IV', 'Sejuani', 'Viego', 'Xin Zhao'],
      ['Ryze', 'Lissandra', 'Anivia', 'Syndra', 'Viktor', 'Ahri'],
      ['Miss Fortune', 'Aphelios', 'Sivir', 'Xayah', 'Varus', 'Ezreal'],
      ['Nami', 'Lulu', 'Milio', 'Braum', 'Rakan', 'Leona'],
    ],
    preferredBans: ['Skarner', 'Rumble', 'Vi', 'Ahri', 'Azir', "Kai'Sa", 'Jax', 'Nautilus'],
    bannedAgainstTargets: ['Sion', 'Ryze', 'Miss Fortune', 'Nidalee', 'Nami'],
  },
}

// Chronological schedule across 4 numeric patches (14.8, 14.9, 14.10, 14.11).
// Pre-Finals (before 2026-04-12T17:00:00Z):
//   Cinder Hawks (team-ch): 28 finished games (8 on 14.8, 8 on 14.9, 9 on 14.10, 6 on 14.11 -> 31 total before Finals; 28 before sample-low-01)
//   Glass Harbor (team-gh): 27 finished games before Finals
//   Iron Veil (team-iv): 23 finished games total
//   Silver Boughs (team-sb): 22 finished games total
//   Amber Crest (team-ac): 12 finished games before sample-low-01 (15 total -> Low sample!)
//   Northwind Spire (team-ns): 12 finished games total (Low sample!)
const SERIES_PLANS: readonly SeriesPlan[] = [
  // --- Patch 14.8 (early Feb 2026) ---
  {
    id: 'sample-s01',
    event: 'Lantern Split',
    stage: 'Week 1',
    scheduledStart: '2026-02-01T14:00:00Z',
    patch: '14.8',
    team1Id: 'team-ch',
    team2Id: 'team-iv',
    winners: ['team-ch', 'team-iv', 'team-ch'],
  },
  {
    id: 'sample-s02',
    event: 'Lantern Split',
    stage: 'Week 1',
    scheduledStart: '2026-02-02T14:00:00Z',
    patch: '14.8',
    team1Id: 'team-gh',
    team2Id: 'team-sb',
    winners: ['team-gh', 'team-sb', 'team-gh'],
  },
  {
    id: 'sample-s03',
    event: 'Lantern Split',
    stage: 'Week 1',
    scheduledStart: '2026-02-03T14:00:00Z',
    patch: '14.8',
    team1Id: 'team-ac',
    team2Id: 'team-ns',
    winners: ['team-ac', 'team-ns', 'team-ac'],
  },
  {
    id: 'sample-s04',
    event: 'Lantern Split',
    stage: 'Week 2',
    scheduledStart: '2026-02-07T14:00:00Z',
    patch: '14.8',
    team1Id: 'team-ch',
    team2Id: 'team-sb',
    winners: ['team-sb', 'team-ch', 'team-ch'],
  },
  {
    id: 'sample-s05',
    event: 'Lantern Split',
    stage: 'Week 2',
    scheduledStart: '2026-02-08T14:00:00Z',
    patch: '14.8',
    team1Id: 'team-gh',
    team2Id: 'team-iv',
    winners: ['team-iv', 'team-gh', 'team-iv'],
  },
  {
    id: 'sample-s06',
    event: 'Lantern Split',
    stage: 'Week 2',
    scheduledStart: '2026-02-12T14:00:00Z',
    patch: '14.8',
    team1Id: 'team-ch',
    team2Id: 'team-gh',
    winners: ['team-gh', 'team-gh'],
  },

  // --- Patch 14.9 (late Feb - early Mar 2026; Cinder Hawks swaps Support) ---
  {
    id: 'sample-s07',
    event: 'Lantern Split',
    stage: 'Week 3',
    scheduledStart: '2026-02-20T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-ch',
    team2Id: 'team-ac',
    winners: ['team-ch', 'team-ac', 'team-ch'],
  },
  {
    id: 'sample-s08',
    event: 'Lantern Split',
    stage: 'Week 3',
    scheduledStart: '2026-02-21T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-gh',
    team2Id: 'team-ns',
    winners: ['team-gh', 'team-gh'],
  },
  {
    id: 'sample-s09',
    event: 'Lantern Split',
    stage: 'Week 3',
    scheduledStart: '2026-02-22T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-iv',
    team2Id: 'team-sb',
    winners: ['team-sb', 'team-iv', 'team-sb'],
  },
  {
    id: 'sample-s10',
    event: 'Lantern Split',
    stage: 'Week 4',
    scheduledStart: '2026-02-27T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-ch',
    team2Id: 'team-ns',
    winners: ['team-ch', 'team-ns', 'team-ch'],
  },
  {
    id: 'sample-s11',
    event: 'Lantern Split',
    stage: 'Week 4',
    scheduledStart: '2026-02-28T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-gh',
    team2Id: 'team-ac',
    winners: ['team-ac', 'team-gh', 'team-gh'],
  },
  {
    id: 'sample-s12',
    event: 'Lantern Split',
    stage: 'Week 4',
    scheduledStart: '2026-03-04T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-ch',
    team2Id: 'team-iv',
    winners: ['team-iv', 'team-iv'],
  },
  {
    id: 'sample-s13',
    event: 'Lantern Split',
    stage: 'Week 5',
    scheduledStart: '2026-03-07T14:00:00Z',
    patch: '14.9',
    team1Id: 'team-gh',
    team2Id: 'team-sb',
    winners: ['team-sb', 'team-gh', 'team-sb'],
  },

  // --- Patch 14.10 (mid Mar - early Apr 2026; Cinder Hawks swaps Jungle & Bot) ---
  {
    id: 'sample-s14',
    event: 'Lantern Split',
    stage: 'Week 6',
    scheduledStart: '2026-03-14T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-ch',
    team2Id: 'team-gh',
    winners: ['team-ch', 'team-gh', 'team-ch'],
  },
  {
    id: 'sample-s15',
    event: 'Lantern Split',
    stage: 'Week 6',
    scheduledStart: '2026-03-15T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-iv',
    team2Id: 'team-ac',
    winners: ['team-iv', 'team-ac', 'team-iv'],
  },
  {
    id: 'sample-s16',
    event: 'Lantern Split',
    stage: 'Week 6',
    scheduledStart: '2026-03-16T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-sb',
    team2Id: 'team-ns',
    winners: ['team-sb', 'team-sb'],
  },
  {
    id: 'sample-s17',
    event: 'Lantern Split',
    stage: 'Week 7',
    scheduledStart: '2026-03-22T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-ch',
    team2Id: 'team-sb',
    winners: ['team-ch', 'team-sb', 'team-ch'],
  },
  {
    id: 'sample-s18',
    event: 'Lantern Split',
    stage: 'Week 7',
    scheduledStart: '2026-03-23T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-gh',
    team2Id: 'team-iv',
    winners: ['team-gh', 'team-iv', 'team-gh'],
  },
  {
    id: 'sample-s19',
    event: 'Lantern Split',
    stage: 'Week 8',
    scheduledStart: '2026-03-29T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-ch',
    team2Id: 'team-gh',
    winners: ['team-gh', 'team-ch', 'team-gh'],
  },
  {
    id: 'sample-s20',
    event: 'Lantern Split',
    stage: 'Week 8',
    scheduledStart: '2026-03-30T14:00:00Z',
    patch: '14.10',
    team1Id: 'team-iv',
    team2Id: 'team-sb',
    winners: ['team-iv', 'team-sb', 'team-iv'],
  },
  {
    id: 'sample-unfinished-01',
    event: 'Lantern Cup',
    stage: 'Group Stage',
    scheduledStart: '2026-04-08T13:00:00Z',
    patch: '14.10',
    team1Id: 'team-iv',
    team2Id: 'team-ch',
    winners: ['team-iv'],
    addUnfinishedGame: true,
  },

  // --- Patch 14.11 (Lantern Cup Playoffs, Apr 2026) ---
  {
    id: 'sample-s22',
    event: 'Lantern Cup',
    stage: 'Play-In',
    scheduledStart: '2026-04-09T14:00:00Z',
    patch: '14.11',
    team1Id: 'team-ch',
    team2Id: 'team-sb',
    winners: ['team-ch', 'team-sb', 'team-ch'],
  },
  {
    id: 'sample-s23',
    event: 'Lantern Cup',
    stage: 'Play-In',
    scheduledStart: '2026-04-09T18:00:00Z',
    patch: '14.11',
    team1Id: 'team-gh',
    team2Id: 'team-ns',
    winners: ['team-gh', 'team-ns', 'team-gh'],
  },
  {
    id: 'sample-bo3-01',
    event: 'Lantern Cup',
    stage: 'Semifinals',
    scheduledStart: '2026-04-10T15:00:00Z',
    patch: '14.11',
    team1Id: 'team-gh',
    team2Id: 'team-iv',
    winners: ['team-gh', 'team-iv', 'team-gh'],
    // Skipped ban on Game 2, turn 5 (first-pick team's 3rd ban left empty; later turns keep true numbers).
    skippedBan: { gameNumber: 2, turn: 5 },
  },
  {
    id: 'sample-low-01',
    event: 'Lantern Cup',
    stage: 'Quarterfinals',
    scheduledStart: '2026-04-11T15:00:00Z',
    patch: '14.11',
    team1Id: 'team-ch',
    team2Id: 'team-ac',
    winners: ['team-ch', 'team-ac', 'team-ch'],
  },
  {
    id: 'sample-bo5-01',
    event: 'Lantern Cup',
    stage: 'Finals',
    scheduledStart: '2026-04-12T17:00:00Z',
    patch: '14.11',
    team1Id: 'team-ch',
    team2Id: 'team-gh',
    winners: ['team-ch', 'team-gh', 'team-ch', 'team-gh', 'team-ch'],
    addBenchedRow: { teamId: 'team-ch', playerId: '900009' },
  },
]

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickWeightedChampion(
  candidates: readonly string[],
  fallback: readonly string[],
  unavailable: ReadonlySet<string>,
  neverPick: ReadonlySet<string> | undefined,
  rng: () => number,
): string {
  const usablePreferred = candidates.filter(
    (champ) => !unavailable.has(champ) && !(neverPick?.has(champ) ?? false),
  )

  if (usablePreferred.length > 0) {
    // Skew strongly toward the earlier entries so core champions accumulate 5+ games naturally.
    const roll = rng()
    let index = 0
    if (roll < 0.42) {
      index = 0
    } else if (roll < 0.68 && usablePreferred.length > 1) {
      index = 1
    } else if (roll < 0.84 && usablePreferred.length > 2) {
      index = 2
    } else {
      index = Math.floor(rng() * usablePreferred.length)
    }
    return usablePreferred[index]!
  }

  for (const champ of fallback) {
    if (!unavailable.has(champ) && !(neverPick?.has(champ) ?? false)) {
      return champ
    }
  }

  throw new Error('Exhausted champion pool while generating sample game')
}

function chooseTeamBans(
  team: TeamConfig,
  opponent: TeamConfig,
  count: number,
  blocked: Set<string>,
  rng: () => number,
): string[] {
  const chosen: string[] = []
  const priorityList: string[] = []

  // Interleave team's own preferred bans with targeted bans against the opponent.
  const maxLen = Math.max(
    team.preferredBans.length,
    opponent.bannedAgainstTargets.length,
  )
  for (let i = 0; i < maxLen; i += 1) {
    const oppTarget = opponent.bannedAgainstTargets[i]
    if (oppTarget !== undefined) priorityList.push(oppTarget)
    const ownPref = team.preferredBans[i]
    if (ownPref !== undefined) priorityList.push(ownPref)
  }

  for (const candidate of priorityList) {
    if (chosen.length >= count) break
    if (blocked.has(candidate)) continue
    // Keep ban selection varied across games while strongly favouring top entries.
    if (chosen.length === 0 || rng() < 0.72) {
      chosen.push(candidate)
      blocked.add(candidate)
    }
  }

  for (const candidate of [...priorityList, ...BAN_FALLBACK_POOL]) {
    if (chosen.length >= count) break
    if (blocked.has(candidate)) continue
    chosen.push(candidate)
    blocked.add(candidate)
  }

  if (chosen.length !== count) {
    throw new Error('Could not choose enough bans for sample game')
  }

  return chosen
}

function chooseTeamPicksForGame(
  team: TeamConfig,
  didWin: boolean,
  seriesId: string,
  gameNumber: number,
  patch: string,
  unavailable: Set<string>,
  rng: () => number,
): [string, string, string, string, string] {
  const picks: string[] = ['', '', '', '', '']

  // Deterministic showcases so every scouting feature has strong, clear signal:
  // 1. Cinder Hawks flexes Jayce between Top (slot 0) and Mid (slot 2) across 14.9/14.10/14.11
  //    (so Flex shows both overall and under Current roster only).
  // 2. Cinder Hawks wins heavily on Rumble (+vs team) and loses heavily on Renekton (-vs team).
  // 3. Glass Harbor wins heavily on Gnar (+vs team) and loses heavily on Ornn (-vs team).
  const forcedSlots = new Map<RoleSlot, string>()

  if (team.id === 'team-ch' && seriesId !== 'sample-bo5-01') {
    const jayceTopSeries = new Set(['sample-s07', 'sample-s14', 'sample-s22', 'sample-low-01'])
    const jayceMidSeries = new Set(['sample-s10', 'sample-s17', 'sample-s19', 'sample-unfinished-01'])

    if (
      jayceTopSeries.has(seriesId) &&
      gameNumber === 1 &&
      !unavailable.has('Jayce')
    ) {
      forcedSlots.set(0, 'Jayce')
    } else if (
      jayceMidSeries.has(seriesId) &&
      gameNumber === 1 &&
      !unavailable.has('Jayce')
    ) {
      forcedSlots.set(2, 'Jayce')
    } else if (didWin && !unavailable.has('Rumble')) {
      forcedSlots.set(0, 'Rumble')
    } else if (!didWin && !unavailable.has('Renekton')) {
      forcedSlots.set(0, 'Renekton')
    }

    // Ensure Cinder Hawks also has high-volume champions in Jungle/Mid/Bot/Support
    if (didWin && !forcedSlots.has(2) && !unavailable.has('Ahri') && rng() < 0.65) {
      forcedSlots.set(2, 'Ahri')
    }
    if (!didWin && !forcedSlots.has(2) && !unavailable.has('Sylas') && rng() < 0.7) {
      forcedSlots.set(2, 'Sylas')
    }
    if (patch !== '14.8' && !unavailable.has("Kai'Sa") && rng() < 0.55) {
      forcedSlots.set(3, "Kai'Sa")
    }
  }

  if (team.id === 'team-gh' && seriesId !== 'sample-bo5-01') {
    if (didWin && !unavailable.has('Gnar')) {
      forcedSlots.set(0, 'Gnar')
    } else if (!didWin && !unavailable.has('Ornn')) {
      forcedSlots.set(0, 'Ornn')
    }
    if (didWin && !unavailable.has('Vi') && rng() < 0.7) {
      forcedSlots.set(1, 'Vi')
    }
    if (!didWin && !unavailable.has('Sejuani') && rng() < 0.7) {
      forcedSlots.set(1, 'Sejuani')
    }
  }

  for (const [slot, champ] of forcedSlots.entries()) {
    picks[slot] = champ
    unavailable.add(champ)
  }

  for (let slot = 0; slot < 5; slot += 1) {
    if (picks[slot] !== '') continue
    const champ = pickWeightedChampion(
      team.rolePools[slot as RoleSlot],
      ROLE_FALLBACK_POOL[slot as RoleSlot],
      unavailable,
      team.neverPick,
      rng,
    )
    picks[slot] = champ
    unavailable.add(champ)
  }

  return picks as [string, string, string, string, string]
}

export function generateSampleTables(
  seed: number = SAMPLE_SEED,
): GeneratedSamplesResult {
  const rng = createMulberry32(seed)

  const seriesHeaders = [...REQUIRED_HEADERS.series, ...OPTIONAL_HEADERS.series]
  const gamesHeaders = [...REQUIRED_HEADERS.games, ...OPTIONAL_HEADERS.games]
  const rostersHeaders = [
    ...REQUIRED_HEADERS.rosters,
    ...OPTIONAL_HEADERS.rosters,
  ]
  const draftActionHeaders = [...DRAFT_ACTION_HEADERS]

  const seriesRows: string[][] = []
  const gamesRows: string[][] = []
  const rostersRows: string[][] = []
  const draftActionRows: string[][] = []

  let nextGameSeq = 1
  let gamesValidated = 0
  let gamesPassed = 0
  const gamesByRowCount: Record<18 | 19 | 20, number> = { 18: 0, 19: 0, 20: 0 }

  for (const plan of SERIES_PLANS) {
    const team1 = TEAMS[plan.team1Id]
    const team2 = TEAMS[plan.team2Id]
    if (team1 === undefined || team2 === undefined) {
      throw new Error(`Unknown team ID in series plan ${plan.id}`)
    }

    seriesRows.push([
      plan.id,
      plan.event,
      plan.stage,
      plan.scheduledStart,
      `${team1.name} vs ${team2.name}`,
    ])

    // Hard Fearless: champions picked in earlier games of this series stay locked.
    const fearlessLocked = new Set<string>()
    let firstPickTeamId = team1.id

    for (let index = 0; index < plan.winners.length; index += 1) {
      const gameNumber = index + 1
      const winnerTeamId = plan.winners[index]!
      const gameId = `sg-${String(nextGameSeq).padStart(4, '0')}`
      nextGameSeq += 1

      const firstTeam = firstPickTeamId === team1.id ? team1 : team2
      const secondTeam = firstPickTeamId === team1.id ? team2 : team1

      // Unavailable champions for picks in this game start with Fearless locks.
      const unavailableForGame = new Set<string>(fearlessLocked)

      // Choose picks first (respecting Fearless locks and neverPick), then choose bans
      // from champions not picked in this game (so a champion is never both banned and picked).
      const firstPicks = chooseTeamPicksForGame(
        firstTeam,
        winnerTeamId === firstTeam.id,
        plan.id,
        gameNumber,
        plan.patch,
        unavailableForGame,
        rng,
      )
      const secondPicks = chooseTeamPicksForGame(
        secondTeam,
        winnerTeamId === secondTeam.id,
        plan.id,
        gameNumber,
        plan.patch,
        unavailableForGame,
        rng,
      )

      const bannedOrPickedInGame = new Set<string>([
        ...firstPicks,
        ...secondPicks,
      ])

      const firstBans = chooseTeamBans(
        firstTeam,
        secondTeam,
        5,
        bannedOrPickedInGame,
        rng,
      )
      const secondBans = chooseTeamBans(
        secondTeam,
        firstTeam,
        5,
        bannedOrPickedInGame,
        rng,
      )

      // Order each team's 5 picks into 1st phase (3 picks) and 2nd phase (2 picks).
      // Keeping Jungle/Mid/Bot often in phase 1 and Top/Support split across phase 1 & 2
      // produces realistic "1st phase", "2nd phase", and "Both" phase labels.
      const firstPickOrder: readonly RoleSlot[] =
        gameNumber % 2 === 1 ? [1, 2, 3, 0, 4] : [0, 1, 3, 2, 4]
      const secondPickOrder: readonly RoleSlot[] =
        gameNumber % 2 === 1 ? [1, 3, 4, 0, 2] : [2, 3, 0, 1, 4]

      const firstOrderedPicks = firstPickOrder.map((slot) => firstPicks[slot]!)
      const secondOrderedPicks = secondPickOrder.map(
        (slot) => secondPicks[slot]!,
      )

      const skippedTurn =
        plan.skippedBan !== undefined &&
        plan.skippedBan.gameNumber === gameNumber
          ? plan.skippedBan.turn
          : null

      const bySequence = new Map<number, ExtractedDraftAction>()
      let fBanIdx = 0
      let sBanIdx = 0
      let fPickIdx = 0
      let sPickIdx = 0

      for (const spec of TOURNAMENT_DRAFT_TURNS) {
        const actingTeam = spec.slot === 'first' ? firstTeam : secondTeam
        let champion: string
        if (spec.action === 'ban') {
          champion =
            spec.slot === 'first'
              ? firstBans[fBanIdx++]!
              : secondBans[sBanIdx++]!
          if (skippedTurn === spec.turn) {
            // Leave the skipped ban turn empty without renumbering later turns.
            continue
          }
        } else {
          champion =
            spec.slot === 'first'
              ? firstOrderedPicks[fPickIdx++]!
              : secondOrderedPicks[sPickIdx++]!
        }

        bySequence.set(spec.turn, {
          seriesId: plan.id,
          gameId,
          sequence: spec.turn,
          teamId: actingTeam.id,
          action: spec.action,
          champion,
        })
      }

      // Build roster rows in team1 then team2 order, matching picks 100%.
      const team1Picks = firstTeam.id === team1.id ? firstPicks : secondPicks
      const team2Picks = firstTeam.id === team2.id ? firstPicks : secondPicks
      const team1Roster = team1.rosterForPatch(plan.patch)
      const team2Roster = team2.rosterForPatch(plan.patch)

      const rosterPicksByTeam = new Map<string, string[]>([
        [team1.id, team1Picks.map((champ) => normalizeChampionName(champ))],
        [team2.id, team2Picks.map((champ) => normalizeChampionName(champ))],
      ])

      gamesValidated += 1
      const validated = validateGameDraftActions(
        plan.id,
        gameId,
        bySequence,
        rosterPicksByTeam,
      )
      if (validated === null) {
        throw new Error(
          `Generated game ${plan.id} G${gameNumber} (${gameId}) failed draft-action validation`,
        )
      }
      gamesPassed += 1
      const rowBucket = validated.length as 18 | 19 | 20
      gamesByRowCount[rowBucket] += 1

      gamesRows.push([
        'lol',
        plan.id,
        String(gameNumber),
        'True',
        winnerTeamId,
        team1.id,
        team1.name,
        team2.id,
        team2.name,
        plan.patch,
        gameId,
      ])

      for (let slot = 0; slot < 5; slot += 1) {
        rostersRows.push([
          'lol',
          plan.id,
          String(gameNumber),
          team1.id,
          team1.name,
          team1Picks[slot]!,
          'active',
          team1Roster[slot]!,
        ])
      }

      if (
        gameNumber === 1 &&
        plan.addBenchedRow !== undefined &&
        plan.addBenchedRow.teamId === team1.id
      ) {
        rostersRows.push([
          'lol',
          plan.id,
          String(gameNumber),
          team1.id,
          team1.name,
          '',
          'inactive',
          plan.addBenchedRow.playerId,
        ])
      }

      for (let slot = 0; slot < 5; slot += 1) {
        rostersRows.push([
          'lol',
          plan.id,
          String(gameNumber),
          team2.id,
          team2.name,
          team2Picks[slot]!,
          'active',
          team2Roster[slot]!,
        ])
      }

      for (const action of validated) {
        draftActionRows.push([
          action.seriesId,
          action.gameId,
          String(action.sequence),
          action.teamId,
          action.action,
          action.champion,
        ])
      }

      // Lock all 10 picks for subsequent games in this series.
      for (const champ of [...team1Picks, ...team2Picks]) {
        fearlessLocked.add(champ)
      }

      // Tournament rule: loser of the previous game gets preference for the next game.
      firstPickTeamId = winnerTeamId === team1.id ? team2.id : team1.id
    }

    if (plan.addUnfinishedGame === true) {
      const unfinishedGameNumber = plan.winners.length + 1
      const unfinishedGameId = `sg-${String(nextGameSeq).padStart(4, '0')}`
      nextGameSeq += 1
      gamesRows.push([
        'lol',
        plan.id,
        String(unfinishedGameNumber),
        'False',
        '',
        team1.id,
        team1.name,
        team2.id,
        team2.name,
        plan.patch,
        unfinishedGameId,
      ])
    }
  }

  const rawFiles: Array<{
    fileName: string
    headers: readonly string[]
    rows: readonly (readonly string[])[]
  }> = [
    { fileName: 'series.csv', headers: seriesHeaders, rows: seriesRows },
    { fileName: 'games.csv', headers: gamesHeaders, rows: gamesRows },
    { fileName: 'rosters.csv', headers: rostersHeaders, rows: rostersRows },
    {
      fileName: 'draft_actions.csv',
      headers: draftActionHeaders,
      rows: draftActionRows,
    },
  ]

  const files: GeneratedSampleFile[] = rawFiles.map(
    ({ fileName, headers, rows }) => {
      const csvText = serializeCsvTable(headers, rows)
      return {
        fileName,
        csvText,
        rowCount: rows.length,
        byteSize: Buffer.byteLength(csvText, 'utf8'),
      }
    },
  )

  const totalByteSize = files.reduce((sum, file) => sum + file.byteSize, 0)

  return {
    files,
    gamesValidated,
    gamesPassed,
    gamesByRowCount,
    totalByteSize,
  }
}

export function writeSampleFiles(
  outputDir: string = path.join(PROJECT_ROOT, 'samples'),
  seed: number = SAMPLE_SEED,
): GeneratedSamplesResult {
  const result = generateSampleTables(seed)
  fs.mkdirSync(outputDir, { recursive: true })
  for (const file of result.files) {
    fs.writeFileSync(path.join(outputDir, file.fileName), file.csvText, 'utf8')
  }
  return result
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1]
  if (entry === undefined) {
    return false
  }
  const current = path.resolve(fileURLToPath(import.meta.url))
  const invoked = path.resolve(entry)
  return process.platform === 'win32'
    ? current.toLowerCase() === invoked.toLowerCase()
    : current === invoked
}

if (isExecutedDirectly()) {
  const result = writeSampleFiles()
  console.log(
    `Validated ${result.gamesValidated} finished games: ${result.gamesPassed} passed (20-row: ${result.gamesByRowCount[20]}, 19-row: ${result.gamesByRowCount[19]}, 18-row: ${result.gamesByRowCount[18]}).`,
  )
  for (const file of result.files) {
    console.log(`${file.fileName}: ${file.rowCount} rows, ${file.byteSize} bytes`)
  }
  console.log(`Total pack size: ${result.totalByteSize} bytes`)
}
