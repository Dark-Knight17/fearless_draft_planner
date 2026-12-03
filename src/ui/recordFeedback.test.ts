import { describe, expect, it } from 'vitest'
import type { EngineError, Series } from '../engine/types'
import {
  formatChampionClickMessage,
  formatDraftSlotMessage,
  formatEngineError,
  formatRecordedGameStatus,
} from './recordFeedback'

const TEAM_NAMES = {
  team1: 'Emerald Wolves',
  team2: 'Amber Hawks',
} as const

describe('formatEngineError', () => {
  it('maps ChampionLocked and DuplicateInGame using resolved champion names or fallback ids', () => {
    const resolveChampionName = (id: string) =>
      id === 'champ-01' ? 'Valkyrie' : undefined

    expect(
      formatEngineError(
        { code: 'ChampionLocked', championId: 'champ-01' },
        { teamNames: TEAM_NAMES, resolveChampionName },
      ),
    ).toBe('Valkyrie is locked from an earlier game in this series.')

    expect(
      formatEngineError(
        { code: 'DuplicateInGame', championId: 'champ-99' },
        { teamNames: TEAM_NAMES, resolveChampionName },
      ),
    ).toBe('champ-99 appears more than once in this game.')
  })

  it('maps team-specific pick and ban count errors using entered team names', () => {
    expect(
      formatEngineError(
        { code: 'WrongPickCount', team: 'team1' },
        { teamNames: TEAM_NAMES },
      ),
    ).toBe('Emerald Wolves must have exactly 5 picks.')

    expect(
      formatEngineError(
        { code: 'WrongBanCount', team: 'team2' },
        { teamNames: TEAM_NAMES },
      ),
    ).toBe('Amber Hawks cannot have more than 5 bans.')
  })

  it('maps WrongGameNumber, SeriesOver, and InvalidSeries to readable sentences', () => {
    const remainingErrors: readonly EngineError[] = [
      { code: 'WrongGameNumber' },
      { code: 'SeriesOver' },
      { code: 'InvalidSeries' },
    ]

    const messages = remainingErrors.map((error) =>
      formatEngineError(error, { teamNames: TEAM_NAMES }),
    )

    expect(messages).toEqual([
      'This game number does not match the next game in the series.',
      'Cannot record another game because the series is already over.',
      'The series data is invalid and cannot be updated.',
    ])
  })
})

describe('formatRecordedGameStatus', () => {
  const samplePicks = {
    team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
    team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
  }

  it('announces the series leader when the series is still in progress', () => {
    const team1Leading: Series = {
      bestOf: 3,
      team1Name: 'Cloud9 Kia',
      team2Name: 'FlyQuest',
      games: [{ gameNumber: 1, picks: samplePicks, winner: 'team1' }],
    }
    expect(formatRecordedGameStatus(team1Leading, 1)).toBe(
      'Game 1 recorded. Cloud9 Kia leads 1-0.',
    )

    const team2Leading: Series = {
      bestOf: 5,
      team1Name: 'Cloud9 Kia',
      team2Name: 'FlyQuest',
      games: [
        { gameNumber: 1, picks: samplePicks, winner: 'team2' },
        { gameNumber: 2, picks: samplePicks, winner: 'team2' },
      ],
    }
    expect(formatRecordedGameStatus(team2Leading, 2)).toBe(
      'Game 2 recorded. FlyQuest leads 2-0.',
    )
  })

  it('announces a tied series score', () => {
    const tiedSeries: Series = {
      bestOf: 3,
      team1Name: 'Cloud9 Kia',
      team2Name: 'FlyQuest',
      games: [
        { gameNumber: 1, picks: samplePicks, winner: 'team1' },
        { gameNumber: 2, picks: samplePicks, winner: 'team2' },
      ],
    }

    expect(formatRecordedGameStatus(tiedSeries, 2)).toBe(
      'Game 2 recorded. Series tied 1-1.',
    )
  })

  it('announces the series winner when the recorded game finishes the series', () => {
    const completedSeries: Series = {
      bestOf: 3,
      team1Name: 'Cloud9 Kia',
      team2Name: 'FlyQuest',
      games: [
        { gameNumber: 1, picks: samplePicks, winner: 'team2' },
        { gameNumber: 2, picks: samplePicks, winner: 'team2' },
      ],
    }

    expect(formatRecordedGameStatus(completedSeries, 2)).toBe(
      'Game 2 recorded. FlyQuest wins the series 2-0.',
    )
  })
})

describe('formatDraftSlotMessage', () => {
  it('prompts for a champion when the selected slot is empty', () => {
    expect(
      formatDraftSlotMessage({
        teamName: 'Cinder Hawks',
        kind: 'pick',
        slotNumber: 3,
        championName: null,
      }),
    ).toBe('Choose a champion for Cinder Hawks pick 3')
  })

  it('explains replacement and clearing when the selected slot is filled', () => {
    expect(
      formatDraftSlotMessage({
        teamName: 'Cinder Hawks',
        kind: 'pick',
        slotNumber: 3,
        championName: 'Ahri',
      }),
    ).toBe(
      'Replacing Ahri in Cinder Hawks pick 3. Choose a champion, or clear the slot.',
    )
  })

  it('uses the selected team and ban kind in a filled-slot message', () => {
    expect(
      formatDraftSlotMessage({
        teamName: 'Glass Harbor',
        kind: 'ban',
        slotNumber: 2,
        championName: 'Ahri',
      }),
    ).toBe(
      'Replacing Ahri in Glass Harbor ban 2. Choose a champion, or clear the slot.',
    )
  })
})

describe('formatChampionClickMessage', () => {
  it('formats locked champion click messages with the game number when known', () => {
    expect(
      formatChampionClickMessage({
        championName: 'Valkyrie',
        status: { kind: 'locked' },
        teamNames: TEAM_NAMES,
        hasSelectedSlot: true,
        lockedGameNumber: 2,
      }),
    ).toBe('Valkyrie is locked for the rest of the series (picked in Game 2).')

    expect(
      formatChampionClickMessage({
        championName: 'Valkyrie',
        status: { kind: 'locked' },
        teamNames: TEAM_NAMES,
        hasSelectedSlot: false,
      }),
    ).toBe('Valkyrie is locked for the rest of the series.')
  })

  it('formats picked and banned champion click messages with entered team names', () => {
    expect(
      formatChampionClickMessage({
        championName: 'Bastion',
        status: { kind: 'picked', team: 'team1' },
        teamNames: TEAM_NAMES,
        hasSelectedSlot: true,
      }),
    ).toBe('Bastion is already picked by Emerald Wolves this game')

    expect(
      formatChampionClickMessage({
        championName: 'Zephyr',
        status: { kind: 'banned', team: 'team2' },
        teamNames: TEAM_NAMES,
        hasSelectedSlot: true,
      }),
    ).toBe('Zephyr is already banned by Amber Hawks this game')
  })

  it('prompts to select a slot when available with no slot selected and returns null when assignable', () => {
    expect(
      formatChampionClickMessage({
        championName: 'Solstice',
        status: { kind: 'available' },
        teamNames: TEAM_NAMES,
        hasSelectedSlot: false,
      }),
    ).toBe('Select a pick or ban slot before choosing Solstice')

    expect(
      formatChampionClickMessage({
        championName: 'Solstice',
        status: { kind: 'available' },
        teamNames: TEAM_NAMES,
        hasSelectedSlot: true,
      }),
    ).toBeNull()
  })
})
