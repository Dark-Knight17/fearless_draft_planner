import { describe, expect, it } from 'vitest'
import { snackbarReducer } from './snackbarReducer'

describe('snackbarReducer', () => {
  it('shows a new message when empty', () => {
    const next = snackbarReducer(null, {
      type: 'show',
      payload: { id: 1, message: 'Game 1 recorded.' },
    })
    expect(next).toEqual({ id: 1, message: 'Game 1 recorded.' })
  })

  it('replaces the current message when showing another', () => {
    const next = snackbarReducer(
      { id: 1, message: 'Game 1 recorded.' },
      { type: 'show', payload: { id: 2, message: 'Undid Game 1.' } },
    )
    expect(next).toEqual({ id: 2, message: 'Undid Game 1.' })
  })

  it('dismisses only when the id matches', () => {
    const state = { id: 2, message: 'Undid Game 1.' }
    expect(snackbarReducer(state, { type: 'dismiss', id: 1 })).toBe(state)
    expect(snackbarReducer(state, { type: 'dismiss', id: 2 })).toBeNull()
  })

  it('clears the current message regardless of id', () => {
    const state = { id: 3, message: 'Series restored from this browser.' }
    expect(snackbarReducer(state, { type: 'clear' })).toBeNull()
  })
})
