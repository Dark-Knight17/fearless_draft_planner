import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ConnectedButtonGroup } from './ConnectedButtonGroup'
import { FilterChip } from './FilterChip'

describe('ConnectedButtonGroup tabs mode', () => {
  it('renders ARIA tablist/tab semantics with selected state and controls in tabs mode', () => {
    const html = renderToStaticMarkup(
      <ConnectedButtonGroup
        name="team-tabs"
        mode="tabs"
        ariaLabel="Select team tendencies"
        options={[
          {
            value: 'team1',
            label: 'Cinder Hawks',
            accent: 'team1',
            id: 'tab-t1',
            controlsId: 'panel-t1',
          },
          {
            value: 'team2',
            label: 'Glass Harbor',
            accent: 'team2',
            id: 'tab-t2',
            controlsId: 'panel-t2',
          },
        ]}
        value="team2"
        onChange={vi.fn()}
      />,
    )

    expect(html).toContain('role="tablist"')
    expect(html).toContain('aria-label="Select team tendencies"')
    expect(html).toContain('role="tab"')
    expect(html).toContain('id="tab-t1"')
    expect(html).toContain('aria-controls="panel-t1"')
    expect(html).toContain('aria-selected="false"')
    expect(html).toContain('tabindex="-1"')
    expect(html).toContain('id="tab-t2"')
    expect(html).toContain('aria-controls="panel-t2"')
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('tabindex="0"')
    expect(html).not.toContain('role="radiogroup"')
  })

  it('keeps radiogroup semantics by default', () => {
    const html = renderToStaticMarkup(
      <ConnectedButtonGroup
        name="team-radio"
        ariaLabel="Select team pool"
        options={[
          { value: 'team1', label: 'Cinder Hawks', accent: 'team1' },
          { value: 'team2', label: 'Glass Harbor', accent: 'team2' },
        ]}
        value="team1"
        onChange={vi.fn()}
      />,
    )

    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('type="radio"')
    expect(html).not.toContain('role="tablist"')
  })
})

describe('FilterChip ariaLabel', () => {
  it('forwards optional aria-label while preserving visible text', () => {
    const html = renderToStaticMarkup(
      <FilterChip selected={false} ariaLabel="Top 21 available" onClick={vi.fn()}>
        Top 21
      </FilterChip>,
    )

    expect(html).toContain('aria-label="Top 21 available"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('>Top 21<')
  })
})
