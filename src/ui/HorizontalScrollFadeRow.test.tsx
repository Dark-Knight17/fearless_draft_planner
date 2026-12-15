import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HorizontalScrollFadeRow } from './HorizontalScrollFadeRow'
import poolCellSheetSource from './PoolCellSheet.tsx?raw'
import teamTendenciesPanelSource from './TeamTendenciesPanel.tsx?raw'

describe('HorizontalScrollFadeRow', () => {
  it('renders the 32px token-gradient fade overlay when overflowing and omits it when not', () => {
    const hiddenHtml = renderToStaticMarkup(
      <HorizontalScrollFadeRow
        ariaLabel="Filter by role"
        fadeTone="surface"
        scrollerClassName="flex overflow-x-auto"
        initialShowFade={false}
      >
        <button type="button">All roles</button>
      </HorizontalScrollFadeRow>,
    )
    expect(hiddenHtml).toContain('role="group"')
    expect(hiddenHtml).not.toContain('data-horizontal-scroll-fade')

    const surfaceFadeHtml = renderToStaticMarkup(
      <HorizontalScrollFadeRow
        ariaLabel="Filter by role"
        fadeTone="surface"
        scrollerClassName="flex overflow-x-auto"
        fadeClassName="medium:hidden"
        initialShowFade
      >
        <button type="button">All roles</button>
      </HorizontalScrollFadeRow>,
    )
    expect(surfaceFadeHtml).toContain('data-horizontal-scroll-fade=""')
    expect(surfaceFadeHtml).toContain('w-8')
    expect(surfaceFadeHtml).toContain(
      'from-surface via-surface/80 to-surface/0',
    )
    expect(surfaceFadeHtml).toContain('medium:hidden')

    const sheetFadeHtml = renderToStaticMarkup(
      <HorizontalScrollFadeRow
        ariaLabel="Class"
        fadeTone="surface-container-low"
        scrollerClassName="flex overflow-x-auto"
        scrollerTestAttr="data-class-filter-row"
        initialShowFade
      >
        <button type="button">All</button>
      </HorizontalScrollFadeRow>,
    )
    expect(sheetFadeHtml).toContain('data-class-filter-row=""')
    expect(sheetFadeHtml).toContain('data-horizontal-scroll-fade=""')
    expect(sheetFadeHtml).toContain(
      'from-surface-container-low via-surface-container-low/80 to-surface-container-low/0',
    )
  })

  it('is shared by both TeamTendenciesPanel (Role row) and PoolCellSheet (Class row)', () => {
    expect(teamTendenciesPanelSource).toContain(
      "import { HorizontalScrollFadeRow } from './HorizontalScrollFadeRow'",
    )
    expect(teamTendenciesPanelSource).toContain('<HorizontalScrollFadeRow')

    expect(poolCellSheetSource).toContain(
      "import { HorizontalScrollFadeRow } from './HorizontalScrollFadeRow'",
    )
    expect(poolCellSheetSource).toContain('<HorizontalScrollFadeRow')
  })
})
