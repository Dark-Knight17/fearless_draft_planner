import { describe, expect, it } from 'vitest'
import {
  formatTeamOptionMeta,
  getRenameToLinkedTeamSuggestion,
  INITIAL_TEAM_LINK_COMBOBOX_STATE,
  reduceTeamLinkComboboxKey,
  resolveTeamNameAfterLink,
} from './teamLinkComboboxState'

describe('teamLinkCombobox keyboard navigation', () => {
  it('opens on ArrowDown/ArrowUp, cycles through options, supports Home/End, selects on Enter, and closes on Escape', () => {
    // Closed -> ArrowDown opens on index 0
    const down1 = reduceTeamLinkComboboxKey(
      INITIAL_TEAM_LINK_COMBOBOX_STATE,
      'ArrowDown',
      3,
    )
    expect(down1).toEqual({
      state: { isOpen: true, activeIndex: 0 },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: false,
    })

    // ArrowDown cycles 0 -> 1 -> 2 -> 0
    const down2 = reduceTeamLinkComboboxKey(down1.state, 'ArrowDown', 3)
    expect(down2.state.activeIndex).toBe(1)
    const down3 = reduceTeamLinkComboboxKey(down2.state, 'ArrowDown', 3)
    expect(down3.state.activeIndex).toBe(2)
    const downWrap = reduceTeamLinkComboboxKey(down3.state, 'ArrowDown', 3)
    expect(downWrap.state.activeIndex).toBe(0)

    // ArrowUp wraps 0 -> 2
    const upWrap = reduceTeamLinkComboboxKey(downWrap.state, 'ArrowUp', 3)
    expect(upWrap.state).toEqual({ isOpen: true, activeIndex: 2 })

    // Home / End
    expect(reduceTeamLinkComboboxKey(upWrap.state, 'Home', 3).state.activeIndex).toBe(0)
    expect(reduceTeamLinkComboboxKey(downWrap.state, 'End', 3).state.activeIndex).toBe(2)

    // Enter selects highlighted option and closes listbox
    const selected = reduceTeamLinkComboboxKey(upWrap.state, 'Enter', 3)
    expect(selected).toEqual({
      state: { isOpen: false, activeIndex: -1 },
      selectIndex: 2,
      preventDefault: true,
      stopPropagation: false,
    })

    // Escape closes open listbox and stops propagation so parent dialogs stay open
    const escaped = reduceTeamLinkComboboxKey(down2.state, 'Escape', 3)
    expect(escaped).toEqual({
      state: { isOpen: false, activeIndex: -1 },
      selectIndex: null,
      preventDefault: true,
      stopPropagation: true,
    })

    // Escape when already closed does not intercept
    const escapedClosed = reduceTeamLinkComboboxKey(
      INITIAL_TEAM_LINK_COMBOBOX_STATE,
      'Escape',
      3,
    )
    expect(escapedClosed.preventDefault).toBe(false)
    expect(escapedClosed.stopPropagation).toBe(false)
  })

  it('formats option metadata with game count and last played date', () => {
    expect(
      formatTeamOptionMeta(1, Date.parse('2026-09-05T12:00:00.000Z')),
    ).toBe('1 game · Last played 5 Sept 2026')
    expect(
      formatTeamOptionMeta(14, Date.parse('2026-10-09T12:00:00.000Z')),
    ).toBe('14 games · Last played 9 Oct 2026')
  })

  it('auto-fills team name only when empty, default, or a case-insensitive part of the linked name', () => {
    // 1. Empty or whitespace -> auto-fills
    expect(resolveTeamNameAfterLink('', 'Team 1', 'Cinder Hawks')).toBe(
      'Cinder Hawks',
    )
    expect(resolveTeamNameAfterLink('   ', 'Team 2', 'Glass Harbor')).toBe(
      'Glass Harbor',
    )

    // 2. Default ("Team 1" / "Team 2", case-insensitive) -> auto-fills
    expect(resolveTeamNameAfterLink('Team 1', 'Team 1', 'Cinder Hawks')).toBe(
      'Cinder Hawks',
    )
    expect(resolveTeamNameAfterLink('team 2', 'Team 2', 'Glass Harbor')).toBe(
      'Glass Harbor',
    )
    // Typing "Team 2" into Team 1 slot is NOT Team 1's default -> kept
    expect(resolveTeamNameAfterLink('Team 2', 'Team 1', 'Cinder Hawks')).toBe(
      'Team 2',
    )

    // 3. Case-insensitive part of the linked name -> auto-fills
    expect(resolveTeamNameAfterLink('hawks', 'Team 1', 'Cinder Hawks')).toBe(
      'Cinder Hawks',
    )
    expect(resolveTeamNameAfterLink('GLASS', 'Team 2', 'Glass Harbor')).toBe(
      'Glass Harbor',
    )

    // 4. Otherwise -> keeps what the coach typed
    expect(
      resolveTeamNameAfterLink('My Scrim Roster', 'Team 1', 'Cinder Hawks'),
    ).toBe('My Scrim Roster')
    expect(
      resolveTeamNameAfterLink('Iron Veil', 'Team 2', 'Glass Harbor'),
    ).toBe('Iron Veil')
  })

  it('suggests renaming to the linked team only when names differ ignoring case and outer spaces', () => {
    expect(getRenameToLinkedTeamSuggestion('My Squad', 'Cinder Hawks')).toBe(
      'Cinder Hawks',
    )
    expect(getRenameToLinkedTeamSuggestion('  cinder hawks  ', 'Cinder Hawks')).toBeNull()
    expect(getRenameToLinkedTeamSuggestion('Cinder Hawks', '  Cinder Hawks  ')).toBeNull()
    expect(getRenameToLinkedTeamSuggestion('Cinder Hawks', null)).toBeNull()
    expect(getRenameToLinkedTeamSuggestion('Cinder Hawks', undefined)).toBeNull()
    expect(getRenameToLinkedTeamSuggestion('My Squad', '   ')).toBeNull()
  })
})
