import { describe, expect, it } from 'vitest'
import {
  BOARD_COLLAPSED_ANNOUNCEMENT,
  BOARD_COLLAPSE_THRESHOLD_PX,
  BOARD_EXPANDED_ANNOUNCEMENT,
  BOARD_EXPAND_THRESHOLD_PX,
  INITIAL_BOARD_MODE_STATE,
  boardModeReducer,
  formatBoardModeAnnouncement,
  getCompactStripSummary,
} from './boardMode'
import type { BoardModeEvent, BoardModeState } from './boardMode'
import {
  createInitialDraftState,
  draftSlotsReducer,
  getDraftSequence,
} from './draftSlots'

function runEvents(
  initial: BoardModeState,
  events: readonly BoardModeEvent[],
  isSticky = true,
): { finalState: BoardModeState; modeChanges: number } {
  let state = initial
  let modeChanges = 0

  for (const event of events) {
    const next = boardModeReducer(state, event, isSticky)
    if (next.mode !== state.mode) {
      modeChanges += 1
    }
    state = next
  }

  return { finalState: state, modeChanges }
}

describe('boardModeReducer', () => {
  it('collapses only when scrolling down strictly past the 120px threshold', () => {
    const atThreshold = boardModeReducer(INITIAL_BOARD_MODE_STATE, {
      type: 'scrolled',
      distanceBelowTop: BOARD_COLLAPSE_THRESHOLD_PX,
      direction: 'down',
    })
    expect(atThreshold).toEqual({ mode: 'expanded', userExpanded: false })

    const scrollingUpPastThreshold = boardModeReducer(
      INITIAL_BOARD_MODE_STATE,
      {
        type: 'scrolled',
        distanceBelowTop: BOARD_COLLAPSE_THRESHOLD_PX + 80,
        direction: 'up',
      },
    )
    expect(scrollingUpPastThreshold).toEqual({
      mode: 'expanded',
      userExpanded: false,
    })

    const pastThresholdDown = boardModeReducer(INITIAL_BOARD_MODE_STATE, {
      type: 'scrolled',
      distanceBelowTop: BOARD_COLLAPSE_THRESHOLD_PX + 1,
      direction: 'down',
    })
    expect(pastThresholdDown).toEqual({
      mode: 'collapsed',
      userExpanded: false,
    })
  })

  it('auto-expands only when scrolling back up within 40px of the top or on reachedTop', () => {
    const collapsed: BoardModeState = { mode: 'collapsed', userExpanded: false }

    const aboveExpand = boardModeReducer(collapsed, {
      type: 'scrolled',
      distanceBelowTop: BOARD_EXPAND_THRESHOLD_PX + 1,
      direction: 'up',
    })
    expect(aboveExpand).toEqual({ mode: 'collapsed', userExpanded: false })

    const scrollingDownNearTop = boardModeReducer(collapsed, {
      type: 'scrolled',
      distanceBelowTop: BOARD_EXPAND_THRESHOLD_PX - 10,
      direction: 'down',
    })
    expect(scrollingDownNearTop).toEqual({
      mode: 'collapsed',
      userExpanded: false,
    })

    const atExpandUp = boardModeReducer(collapsed, {
      type: 'scrolled',
      distanceBelowTop: BOARD_EXPAND_THRESHOLD_PX,
      direction: 'up',
    })
    expect(atExpandUp).toEqual({ mode: 'expanded', userExpanded: false })

    const viaReachedTop = boardModeReducer(collapsed, { type: 'reachedTop' })
    expect(viaReachedTop).toEqual({ mode: 'expanded', userExpanded: false })
  })

  it('does not oscillate when scrolling jitters around 120px', () => {
    const { finalState, modeChanges } = runEvents(INITIAL_BOARD_MODE_STATE, [
      { type: 'scrolled', distanceBelowTop: 118, direction: 'down' },
      { type: 'scrolled', distanceBelowTop: 122, direction: 'down' },
      { type: 'scrolled', distanceBelowTop: 119, direction: 'up' },
      { type: 'scrolled', distanceBelowTop: 125, direction: 'down' },
      { type: 'scrolled', distanceBelowTop: 112, direction: 'up' },
      { type: 'scrolled', distanceBelowTop: 126, direction: 'down' },
      { type: 'scrolled', distanceBelowTop: 115, direction: 'up' },
    ])

    expect(finalState).toEqual({ mode: 'collapsed', userExpanded: false })
    expect(modeChanges).toBe(1)
  })

  it('does not oscillate when scrolling jitters around 40px', () => {
    const collapsed: BoardModeState = { mode: 'collapsed', userExpanded: false }
    const { finalState, modeChanges } = runEvents(collapsed, [
      { type: 'scrolled', distanceBelowTop: 44, direction: 'up' },
      { type: 'scrolled', distanceBelowTop: 38, direction: 'up' },
      { type: 'scrolled', distanceBelowTop: 43, direction: 'down' },
      { type: 'scrolled', distanceBelowTop: 35, direction: 'up' },
      { type: 'scrolled', distanceBelowTop: 48, direction: 'down' },
      { type: 'scrolled', distanceBelowTop: 39, direction: 'up' },
    ])

    expect(finalState).toEqual({ mode: 'expanded', userExpanded: false })
    expect(modeChanges).toBe(1)
  })

  it('suppresses scroll collapse after manual expand until reachedTop or manual collapse', () => {
    const collapsed: BoardModeState = { mode: 'collapsed', userExpanded: false }

    const manuallyExpanded = boardModeReducer(collapsed, { type: 'toggled' })
    expect(manuallyExpanded).toEqual({ mode: 'expanded', userExpanded: true })

    // Scrolling down past 120px stays expanded while userExpanded is true
    const afterScrollDown = boardModeReducer(manuallyExpanded, {
      type: 'scrolled',
      distanceBelowTop: 300,
      direction: 'down',
    })
    expect(afterScrollDown).toEqual({ mode: 'expanded', userExpanded: true })

    // Manual toggle back to collapsed clears userExpanded
    const manuallyCollapsed = boardModeReducer(afterScrollDown, {
      type: 'toggled',
    })
    expect(manuallyCollapsed).toEqual({
      mode: 'collapsed',
      userExpanded: false,
    })

    // Re-expand manually, then reachedTop clears userExpanded so next scroll collapses again
    const reExpanded = boardModeReducer(manuallyCollapsed, { type: 'toggled' })
    const afterTop = boardModeReducer(reExpanded, { type: 'reachedTop' })
    expect(afterTop).toEqual({ mode: 'expanded', userExpanded: false })

    const collapsesAgain = boardModeReducer(afterTop, {
      type: 'scrolled',
      distanceBelowTop: 150,
      direction: 'down',
    })
    expect(collapsesAgain).toEqual({ mode: 'collapsed', userExpanded: false })
  })

  it('collapses on search focus only for coarse pointers and even when userExpanded', () => {
    const userExpanded: BoardModeState = {
      mode: 'expanded',
      userExpanded: true,
    }

    const finePointer = boardModeReducer(userExpanded, {
      type: 'searchFocused',
      isTouch: false,
    })
    expect(finePointer).toEqual({ mode: 'expanded', userExpanded: true })

    const touchPointer = boardModeReducer(userExpanded, {
      type: 'searchFocused',
      isTouch: true,
    })
    expect(touchPointer).toEqual({ mode: 'collapsed', userExpanded: false })
  })

  it('forces expanded mode whenever the wrapper is not sticky', () => {
    const collapsed: BoardModeState = { mode: 'collapsed', userExpanded: false }

    expect(
      boardModeReducer(collapsed, { type: 'stickyChanged', isSticky: false }),
    ).toEqual({ mode: 'expanded', userExpanded: false })

    expect(
      boardModeReducer(
        INITIAL_BOARD_MODE_STATE,
        { type: 'scrolled', distanceBelowTop: 400, direction: 'down' },
        false,
      ),
    ).toEqual({ mode: 'expanded', userExpanded: false })

    expect(
      boardModeReducer(
        INITIAL_BOARD_MODE_STATE,
        { type: 'searchFocused', isTouch: true },
        false,
      ),
    ).toEqual({ mode: 'expanded', userExpanded: false })
  })
})

describe('getCompactStripSummary', () => {
  const teamNames = { team1: 'Amber Foxes', team2: 'Cobalt Owls' } as const

  it.each(['team1', 'team2'] as const)(
    'follows all 20 turns of the draft order when firstPick is %s and reports Draft complete when full',
    (firstPick) => {
      const sequence = getDraftSequence(firstPick)
      let draft = createInitialDraftState(firstPick)

      for (let i = 0; i < sequence.length; i += 1) {
        const expected = sequence[i]!
        const summary = getCompactStripSummary(draft, teamNames)
        expect(summary.complete).toBe(false)
        if (!summary.complete) {
          expect(summary.team).toBe(expected.team)
          expect(summary.teamName).toBe(teamNames[expected.team])
          expect(summary.kind).toBe(expected.kind)
          expect(summary.slotIndex).toBe(expected.index)
          expect(summary.targetLabel).toBe(
            `${expected.kind === 'pick' ? 'Pick' : 'Ban'} ${expected.index + 1}`,
          )
        }

        draft = draftSlotsReducer(draft, {
          type: 'assignChampion',
          championId: `Champ${i + 1}`,
        })
      }

      expect(getCompactStripSummary(draft, teamNames)).toEqual({
        complete: true,
        label: 'Draft complete',
      })
    },
  )

  it('prefers the explicitly selected slot over the first empty slot', () => {
    let draft = createInitialDraftState('team1')
    draft = draftSlotsReducer(draft, {
      type: 'selectSlot',
      slot: { team: 'team2', kind: 'pick', index: 2 },
    })

    const summary = getCompactStripSummary(draft, teamNames)
    expect(summary).toEqual({
      complete: false,
      team: 'team2',
      teamName: 'Cobalt Owls',
      kind: 'pick',
      slotIndex: 2,
      targetLabel: 'Pick 3',
      groupSlots: [null, null, null, null, null],
    })
  })
})

describe('formatBoardModeAnnouncement', () => {
  it('announces collapse and expand transitions and stays silent when unchanged', () => {
    expect(formatBoardModeAnnouncement('expanded', 'collapsed')).toBe(
      BOARD_COLLAPSED_ANNOUNCEMENT,
    )
    expect(formatBoardModeAnnouncement('collapsed', 'expanded')).toBe(
      BOARD_EXPANDED_ANNOUNCEMENT,
    )
    expect(formatBoardModeAnnouncement('expanded', 'expanded')).toBeNull()
    expect(formatBoardModeAnnouncement('collapsed', 'collapsed')).toBeNull()
  })
})
