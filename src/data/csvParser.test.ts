import { describe, expect, it } from 'vitest'
import { parseCsv, parseCsvTable } from './csvParser'

describe('csvParser', () => {
  it('parses simple comma-separated rows keyed by header columns', () => {
    const csv = [
      'series_id,event,stage',
      'series-101,Spring Cup,Quarterfinals',
      'series-102,Autumn Clash,Finals',
    ].join('\n')

    const table = parseCsvTable(csv)
    expect(table.headers).toEqual(['series_id', 'event', 'stage'])
    expect(table.rows).toEqual([
      {
        series_id: 'series-101',
        event: 'Spring Cup',
        stage: 'Quarterfinals',
      },
      {
        series_id: 'series-102',
        event: 'Autumn Clash',
        stage: 'Finals',
      },
    ])
    expect(parseCsv(csv)).toEqual(table.rows)
  })

  it('handles quoted fields containing commas, escaped double quotes, and embedded line breaks', () => {
    const csv =
      'id,label,notes\r\n' +
      'item-1,"Emerald Wolves, North","Coach said ""hold priority""\nand rotate"\r\n' +
      'item-2,"Amber ""Solar"" Hawks","Line one\r\nLine two"\r\n'

    expect(parseCsv(csv)).toEqual([
      {
        id: 'item-1',
        label: 'Emerald Wolves, North',
        notes: 'Coach said "hold priority"\nand rotate',
      },
      {
        id: 'item-2',
        label: 'Amber "Solar" Hawks',
        notes: 'Line one\r\nLine two',
      },
    ])
  })

  it('strips a leading UTF-8 BOM from the first header column and supports CRLF rows', () => {
    const csv =
      '\uFEFFteam_id,team_name,finished\r\n' +
      'team-10,Emerald Wolves,True\r\n' +
      'team-20,Amber Hawks,False\r\n'

    const table = parseCsvTable(csv)
    expect(table.headers).toEqual(['team_id', 'team_name', 'finished'])
    expect(table.rows).toEqual([
      {
        team_id: 'team-10',
        team_name: 'Emerald Wolves',
        finished: 'True',
      },
      {
        team_id: 'team-20',
        team_name: 'Amber Hawks',
        finished: 'False',
      },
    ])
  })

  it('preserves empty cells at the start, middle, and end of rows', () => {
    const csv = [
      'col_a,col_b,col_c',
      ',middle-only,',
      'first-only,,',
      ',,last-only',
    ].join('\r\n')

    expect(parseCsv(csv)).toEqual([
      { col_a: '', col_b: 'middle-only', col_c: '' },
      { col_a: 'first-only', col_b: '', col_c: '' },
      { col_a: '', col_b: '', col_c: 'last-only' },
    ])
  })

  it('returns headers with zero rows for header-only CSV input with or without a trailing newline', () => {
    expect(parseCsvTable('series_id,event,stage,scheduled_start,teams')).toEqual(
      {
        headers: ['series_id', 'event', 'stage', 'scheduled_start', 'teams'],
        rows: [],
      },
    )

    expect(
      parseCsvTable('\uFEFFseries_id,event,stage,scheduled_start,teams\r\n'),
    ).toEqual({
      headers: ['series_id', 'event', 'stage', 'scheduled_start', 'teams'],
      rows: [],
    })
  })

  it('returns empty headers and rows for empty input', () => {
    expect(parseCsvTable('')).toEqual({ headers: [], rows: [] })
    expect(parseCsvTable('\uFEFF')).toEqual({ headers: [], rows: [] })
    expect(parseCsv('')).toEqual([])
  })
})
