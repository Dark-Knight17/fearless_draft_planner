import { describe, expect, it } from 'vitest'
import type { EngineError, Series } from '../engine/types'
import { getDraftSequence } from './draftSlots'
import {
  formatChampionClickMessage,
  formatDraftSlotMessage,
  formatDraftStatusMessage,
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

describe('formatDraftStatusMessage', () => {
  it('adds the selected slot turn and phase caption above the existing prompt', () => {
    const firstPickSlot = getDraftSequence('team1')[6]!

    expect(
      formatDraftStatusMessage({
        firstPick: 'team1',
        selectedSlot: firstPickSlot,
        championName: null,
        teamNames: TEAM_NAMES,
        hasAnyDraftEntry: false,
        allPicksFilled: false,
      }),
    ).toEqual({
      caption: 'Turn 7 of 20 · Pick phase 1',
      message: 'Choose a champion for Emerald Wolves pick 1',
    })
  })

  it('uses the specified caption label for each draft phase', () => {
    const sequence = getDraftSequence('team1')
    const phaseSlots = [
      { slot: sequence[0]!, caption: 'Turn 1 of 20 · Ban phase 1' },
      { slot: sequence[6]!, caption: 'Turn 7 of 20 · Pick phase 1' },
      { slot: sequence[12]!, caption: 'Turn 13 of 20 · Ban phase 2' },
      { slot: sequence[16]!, caption: 'Turn 17 of 20 · Pick phase 2' },
    ]

    for (const { slot, caption } of phaseSlots) {
      expect(
        formatDraftStatusMessage({
          firstPick: 'team1',
          selectedSlot: slot,
          championName: null,
          teamNames: TEAM_NAMES,
          hasAnyDraftEntry: false,
          allPicksFilled: false,
        }).caption,
      ).toBe(caption)
    }
  })

  it('prompts to begin or continue when no slot is selected', () => {
    const baseOptions = {
      firstPick: 'team1' as const,
      selectedSlot: null,
      championName: null,
      teamNames: TEAM_NAMES,
      allPicksFilled: false,
    }

    expect(
      formatDraftStatusMessage({ ...baseOptions, hasAnyDraftEntry: false }),
    ).toEqual({ caption: null, message: 'Select a slot to begin' })
    expect(
      formatDraftStatusMessage({ ...baseOptions, hasAnyDraftEntry: true }),
    ).toEqual({ caption: null, message: 'Select a slot to continue' })
  })

  it('announces when all ten picks are filled without a selected slot', () => {
    expect(
      formatDraftStatusMessage({
        firstPick: 'team2',
        selectedSlot: null,
        championName: null,
        teamNames: TEAM_NAMES,
        hasAnyDraftEntry: true,
        allPicksFilled: true,
      }),
    ).toEqual({
      caption: null,
      message: 'All 10 picks are in. Record the game when you are ready.',
    })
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
