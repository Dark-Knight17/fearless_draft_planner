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
    // Appears under both Team 1 and Team 2
    expect(loadedHtml.match(/role="combobox"/g) ?? []).toHaveLength(2)
    expect(loadedHtml).toContain('Link to team in loaded data')
    // Linking keeps the typed team name ("Team 1") untouched while showing linked team + Remove link
    expect(loadedHtml).toContain('value="Team 1"')
    expect(loadedHtml).toContain('Linked: Cinder Hawks')
    expect(loadedHtml).toContain('18 games · Last played 9 Oct 2026')
    expect(loadedHtml).toContain('>Remove link<')
  })

  it('renders combobox options with name, game count, and last played date, and shows not-found message for missing IDs', () => {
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
    expect(notFoundHtml).toContain('>Remove link<')
  })
})
