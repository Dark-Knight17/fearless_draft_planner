import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ImportedTeamSummary } from '../data/teamDirectory'
import { SeriesSetup } from './SeriesSetup'
import { TeamLinkCombobox } from './TeamLinkCombobox'

const TEAM_DIRECTORY: readonly ImportedTeamSummary[] = [
  {
    id: 'team-ch-1',
    name: 'Cinder Hawks',
    gameCount: 18,
    lastPlayedIso: '2026-10-09T15:00:00.000Z',
    lastPlayedMs: Date.parse('2026-10-09T15:00:00.000Z'),
  },
  {
    id: 'team-ch-2',
    name: 'Cinder Hawks Academy',
    gameCount: 6,
    lastPlayedIso: '2026-09-12T12:00:00.000Z',
    lastPlayedMs: Date.parse('2026-09-12T12:00:00.000Z'),
  },
]

describe('SeriesSetup and TeamLinkCombobox', () => {
  it('hides the link search fields when no data is loaded and shows them under each team name when data is loaded', () => {
    const noDataHtml = renderToStaticMarkup(
      <SeriesSetup onStartSeries={vi.fn()} onStartDemo={vi.fn()} />,
    )
    expect(noDataHtml).not.toContain('Link to team in loaded data')
    expect(noDataHtml).not.toContain('role="combobox"')

    const loadedHtml = renderToStaticMarkup(
      <SeriesSetup
        teamDirectory={TEAM_DIRECTORY}
        initialLinkedTeamIds={{ team1: 'team-ch-1' }}
        onStartSeries={vi.fn()}
        onStartDemo={vi.fn()}
      />,
    )
    // Team 1 is linked -> search combobox is replaced by compact linked card; Team 2 is unlinked -> search combobox stays
    expect(loadedHtml.match(/role="combobox"/g) ?? []).toHaveLength(1)
    expect(loadedHtml).toContain('Link to team in loaded data')
    expect(loadedHtml).toContain('data-linked-team-card=""')
    expect(loadedHtml).toContain('data-linked-team-meta=""')
    expect(loadedHtml).toContain('overflow-hidden')
    expect(loadedHtml).toContain('-ml-3 flex flex-wrap')
    expect(loadedHtml).toContain('Cinder Hawks')
    expect(loadedHtml).toContain('18 games')
    expect(loadedHtml).toContain('Last played 9 Oct 2026')
    // No standalone dot between the two items (each item carries its own clipped leading dot so wrapping never leaves a trailing dot)
    expect(loadedHtml).not.toContain('</span><span aria-hidden="true">·</span><span>')
    expect(loadedHtml).toContain('aria-label="Remove link to Cinder Hawks"')
    expect(loadedHtml).toContain('min-h-12 min-w-12')
  })

  it('renders combobox options with name, game count, and last played date, and shows not-found card without search input for missing IDs', () => {
    const openHtml = renderToStaticMarkup(
      <TeamLinkCombobox
        teamSlotLabel="Team 1"
        teams={TEAM_DIRECTORY}
        selectedTeamId={null}
        dataLoaded
        initialOpen
        initialQuery="Cinder"
        onSelectTeamId={vi.fn()}
      />,
    )
    expect(openHtml).toContain('role="combobox"')
    expect(openHtml).toContain('aria-autocomplete="list"')
    expect(openHtml).toContain('aria-expanded="true"')
    expect(openHtml).toContain('role="listbox"')
    expect(openHtml).toContain('role="option"')
    expect(openHtml).toContain('Cinder Hawks')
    expect(openHtml).toContain('18 games · Last played 9 Oct 2026')
    expect(openHtml).toContain('Cinder Hawks Academy')
    expect(openHtml).toContain('6 games · Last played 12 Sept 2026')

    const notFoundHtml = renderToStaticMarkup(
      <TeamLinkCombobox
        teamSlotLabel="Team 1"
        teams={TEAM_DIRECTORY}
        selectedTeamId="team-missing"
        dataLoaded
        onSelectTeamId={vi.fn()}
      />,
    )
    expect(notFoundHtml).toContain('Linked team not found in the loaded data')
    expect(notFoundHtml).toContain('aria-label="Remove link to Team 1"')
    expect(notFoundHtml).not.toContain('role="combobox"')
  })
})
