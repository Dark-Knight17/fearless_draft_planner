import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ImportedTeamSummary } from '../data/teamDirectory'
import { createSeries } from '../engine/rules'
import { SeriesSettingsDialog } from './SeriesSettingsDialog'

const TEAM_DIRECTORY: readonly ImportedTeamSummary[] = [
  {
    id: 'team-nsv',
    name: 'Northern Starlight Vanguard',
    gameCount: 14,
    lastPlayedIso: '2026-10-09T15:00:00.000Z',
    lastPlayedMs: Date.parse('2026-10-09T15:00:00.000Z'),
  },
  {
    id: 'team-gha',
    name: 'Glass Harbor Academy',
    gameCount: 9,
    lastPlayedIso: '2026-10-04T12:00:00.000Z',
    lastPlayedMs: Date.parse('2026-10-04T12:00:00.000Z'),
  },
]

const DATA_LOAD_PROPS = {
  isLoading: false,
  errorMessage: null,
  onAddFiles: vi.fn(async () => undefined),
}

describe('SeriesSettingsDialog rename-to-linked button', () => {
  it('shows "Rename to <team>" only when linked and names differ (ignoring case and outer spaces), hides once matched, and allows wrapping', () => {
    // Team 1 differs ("My Squad" vs "Northern Starlight Vanguard"), Team 2 matches ignoring case & spaces
    const series = createSeries(3, 'My Squad', '  glass harbor academy  ')
    const htmlDiffer = renderToStaticMarkup(
      <SeriesSettingsDialog
        open
        series={series}
        linkedTeamIds={{ team1: 'team-nsv', team2: 'team-gha' }}
        teamDirectory={TEAM_DIRECTORY}
        dataLoaded
        dataLoadProps={DATA_LOAD_PROPS}
        onChangeTeamName={vi.fn()}
        onChangeLinkedTeamId={vi.fn()}
        onClose={vi.fn()}
      />,
    )

    expect(htmlDiffer).toContain('data-rename-to-linked="team1"')
    expect(htmlDiffer).toContain('Rename to Northern Starlight Vanguard')
    expect(htmlDiffer).not.toContain('data-rename-to-linked="team2"')
    expect(htmlDiffer).not.toContain('Rename to Glass Harbor Academy')
    // Accessible name comes directly from visible text (no aria-label override) and long names wrap cleanly
    const renameBtnMatch = htmlDiffer.match(
      /<button[^>]*data-rename-to-linked="team1"[^>]*>[\s\S]*?<\/button>/,
    )
    expect(renameBtnMatch).not.toBeNull()
    expect(renameBtnMatch![0]).not.toContain('aria-label=')
    expect(renameBtnMatch![0]).toContain('!whitespace-normal')
    expect(renameBtnMatch![0]).toContain('break-words')

    // Once Team 1 is renamed to match the linked name -> button disappears
    const matchedSeries = {
      ...series,
      team1Name: 'Northern Starlight Vanguard',
    }
    const htmlMatched = renderToStaticMarkup(
      <SeriesSettingsDialog
        open
        series={matchedSeries}
        linkedTeamIds={{ team1: 'team-nsv', team2: 'team-gha' }}
        teamDirectory={TEAM_DIRECTORY}
        dataLoaded
        dataLoadProps={DATA_LOAD_PROPS}
        onChangeTeamName={vi.fn()}
        onChangeLinkedTeamId={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(htmlMatched).not.toContain('data-rename-to-linked=')
    expect(htmlMatched).not.toContain('Rename to Northern Starlight Vanguard')

    // Unlinked team -> never shows rename button
    const htmlUnlinked = renderToStaticMarkup(
      <SeriesSettingsDialog
        open
        series={createSeries(3, 'My Squad', 'Other Squad')}
        linkedTeamIds={{}}
        teamDirectory={TEAM_DIRECTORY}
        dataLoaded
        dataLoadProps={DATA_LOAD_PROPS}
        onChangeTeamName={vi.fn()}
        onChangeLinkedTeamId={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(htmlUnlinked).not.toContain('data-rename-to-linked=')
  })
})
