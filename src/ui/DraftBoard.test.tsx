import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Champion } from '../data/championParser'
import { createSeries, recordGame } from '../engine/rules'
import { DraftBoard } from './DraftBoard'

const CATALOG: readonly Champion[] = [
  { id: 'c1', name: 'Ashblade', iconUrl: 'https://example.test/c1.png', tags: ['Fighter'] },
  { id: 'c2', name: 'Bramble', iconUrl: 'https://example.test/c2.png', tags: ['Tank'] },
  { id: 'c3', name: 'Cinder', iconUrl: 'https://example.test/c3.png', tags: ['Mage'] },
  { id: 'c4', name: 'Drift', iconUrl: 'https://example.test/c4.png', tags: ['Marksman'] },
  { id: 'c5', name: 'Ember', iconUrl: 'https://example.test/c5.png', tags: ['Support'] },
  { id: 'c6', name: 'Frost', iconUrl: 'https://example.test/c6.png', tags: ['Fighter'] },
  { id: 'c7', name: 'Gale', iconUrl: 'https://example.test/c7.png', tags: ['Tank'] },
  { id: 'c8', name: 'Hollow', iconUrl: 'https://example.test/c8.png', tags: ['Mage'] },
  { id: 'c9', name: 'Iron', iconUrl: 'https://example.test/c9.png', tags: ['Marksman'] },
  { id: 'c10', name: 'Jade', iconUrl: 'https://example.test/c10.png', tags: ['Support'] },
]

describe('DraftBoard new game active turn', () => {
  it('starts a new game with the first-pick team Ban 1 as the active selected slot', () => {
    // Game 1 -> team1 picks first -> team1 Ban 1 is active
    const game1Series = createSeries(3, 'Cinder Hawks', 'Glass Harbor')
    const game1Html = renderToStaticMarkup(
      <DraftBoard
        series={game1Series}
        champions={CATALOG}
        lockGameMap={new Map()}
        onRecordGame={vi.fn()}
      />,
    )
    const pressedGame1 = (
      game1Html.match(/<button[^>]*aria-pressed="true"[^>]*>/g) ?? []
    )
    expect(pressedGame1).toHaveLength(1)
    expect(pressedGame1[0]).toContain('aria-label="Cinder Hawks ban 1, empty"')

    // After team1 wins Game 1 -> team2 (loser) picks first in Game 2 -> team2 Ban 1 is active
    const recorded = recordGame(game1Series, {
      gameNumber: 1,
      picks: {
        team1: ['c1', 'c2', 'c3', 'c4', 'c5'],
        team2: ['c6', 'c7', 'c8', 'c9', 'c10'],
      },
      winner: 'team1',
    })
    if (!recorded.ok) throw new Error('Expected game 1 to record')

    const game2Html = renderToStaticMarkup(
      <DraftBoard
        series={recorded.value}
        champions={CATALOG}
        lockGameMap={new Map()}
        onRecordGame={vi.fn()}
      />,
    )
    const pressedGame2 = (
      game2Html.match(/<button[^>]*aria-pressed="true"[^>]*>/g) ?? []
    )
    expect(pressedGame2).toHaveLength(1)
    expect(pressedGame2[0]).toContain('aria-label="Glass Harbor ban 1, empty"')
  })
})
