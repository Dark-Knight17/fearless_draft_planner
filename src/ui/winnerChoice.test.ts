import { describe, expect, it } from 'vitest'
import { acceptWinnerChoice } from './winnerChoice'

describe('acceptWinnerChoice', () => {
  it('accepts a choice only while the dialog is open and before one was accepted', () => {
    expect(acceptWinnerChoice(true, false, 'team1')).toBe('team1')
  })

  it('ignores a later choice after the dialog already accepted one', () => {
    expect(acceptWinnerChoice(true, true, 'team2')).toBeNull()
  })

  it('ignores choices while the dialog is closed', () => {
    expect(acceptWinnerChoice(false, false, 'team2')).toBeNull()
  })
})