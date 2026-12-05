import { describe, expect, it } from 'vitest'
import { publishedBoardHeight } from './draftBoardHeight'

describe('publishedBoardHeight', () => {
  it('rounds a positive sticky height up to the next whole pixel', () => {
    expect(publishedBoardHeight('sticky', 172.4)).toBe(173)
  })

  it('publishes zero when the board is not sticky', () => {
    expect(publishedBoardHeight('static', 172.4)).toBe(0)
  })

  it('publishes zero when the board has no visible height', () => {
    expect(publishedBoardHeight('sticky', 0)).toBe(0)
  })
})