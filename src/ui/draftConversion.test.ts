import { describe, expect, it } from 'vitest'
import type { Game } from '../engine/types'
import { draftFromGame, draftToGame } from './draftConversion'
import { createInitialDraftState } from './draftSlots'
import type { DraftState } from './draftSlots'

describe('draftConversion', () => {
  it('returns null when any pick slot is empty for either team', () => {
    expect(draftToGame(createInitialDraftState(), 1, 'team1')).toBeNull()

    const missingTeam1Pick: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', null],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: null,
    }
    expect(draftToGame(missingTeam1Pick, 1, 'team1')).toBeNull()

    const missingTeam2Pick: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', null, 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: null,
    }
    expect(draftToGame(missingTeam2Pick, 2, 'team2')).toBeNull()
  })

  it('converts a full draft with no bans and omits the bans field', () => {
    const draft: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team1', kind: 'ban', index: 0 },
    }

    const game = draftToGame(draft, 1, 'team1')

    expect(game).toEqual({
      gameNumber: 1,
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      winner: 'team1',
    })
    expect(game !== null && 'bans' in game).toBe(false)
  })

  it('compacts partial and sparse bans per team and omits empty team ban lists', () => {
    const draft: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: [null, 'champ-11', null, 'champ-12', null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: null,
    }

    const game = draftToGame(draft, 2, 'team2')

    expect(game).toEqual({
      gameNumber: 2,
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: ['champ-11', 'champ-12'],
      },
      winner: 'team2',
    })
  })

  it('restores DraftState from games with no bans, partial bans, and full round trips', () => {
    const noBansGame: Game = {
      gameNumber: 1,
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      winner: 'team1',
    }

    expect(draftFromGame(noBansGame)).toEqual({
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: [null, null, null, null, null],
        team2: [null, null, null, null, null],
      },
      firstPick: 'team1',
      selectedSlot: null,
    })

    const initialDraft: DraftState = {
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: ['champ-11', 'champ-12', 'champ-13', null, null],
        team2: [null, 'champ-14', null, 'champ-15', 'champ-16'],
      },
      firstPick: 'team1',
      selectedSlot: { team: 'team2', kind: 'ban', index: 2 },
    }

    const convertedGame = draftToGame(initialDraft, 3, 'team1')
    expect(convertedGame).not.toBeNull()

    const restored = draftFromGame(convertedGame!)
    expect(restored).toEqual({
      picks: {
        team1: ['champ-01', 'champ-02', 'champ-03', 'champ-04', 'champ-05'],
        team2: ['champ-06', 'champ-07', 'champ-08', 'champ-09', 'champ-10'],
      },
      bans: {
        team1: ['champ-11', 'champ-12', 'champ-13', null, null],
        team2: ['champ-14', 'champ-15', 'champ-16', null, null],
      },
      firstPick: 'team1',
      selectedSlot: null,
    })
  })
})
