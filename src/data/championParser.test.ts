import { describe, expect, it } from 'vitest'
import { parseChampions } from './championParser'

const makeChampionPayload = () => ({
  type: 'champion',
  format: 'standAloneComplex',
  version: '99.1.1',
  data: {
    Thornbark: {
      version: '99.1.1',
      id: 'Thornbark',
      key: '901',
      name: 'Thornbark',
      title: 'the Moss Sentinel',
      tags: ['Tank', 'Support'],
    },
    StoneSimian: {
      version: '99.1.1',
      id: 'StoneSimian',
      key: '902',
      name: 'Bramble',
      title: 'the Crag Trickster',
      tags: ['Fighter', 'Assassin'],
    },
    Ashpaw: {
      version: '99.1.1',
      id: 'Ashpaw',
      key: '903',
      name: 'Ashpaw',
      title: 'the Ember Hound',
      tags: ['Marksman'],
    },
    Coraline: {
      version: '99.1.1',
      id: 'Coraline',
      key: '904',
      name: 'Coraline',
      title: 'the Reef Weaver',
      tags: ['Mage', 'Support'],
    },
  },
})

describe('parseChampions', () => {
  it('maps Data Dragon ids, display names, tags, and versioned icon URLs sorted by name', () => {
    const result = parseChampions(makeChampionPayload(), '99.1.1')

    expect(result).toEqual({
      ok: true,
      value: [
        {
          id: 'Ashpaw',
          name: 'Ashpaw',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Ashpaw.png',
          tags: ['Marksman'],
        },
        {
          id: 'StoneSimian',
          name: 'Bramble',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/StoneSimian.png',
          tags: ['Fighter', 'Assassin'],
        },
        {
          id: 'Coraline',
          name: 'Coraline',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Coraline.png',
          tags: ['Mage', 'Support'],
        },
        {
          id: 'Thornbark',
          name: 'Thornbark',
          iconUrl:
            'https://ddragon.leagueoflegends.com/cdn/99.1.1/img/champion/Thornbark.png',
          tags: ['Tank', 'Support'],
        },
      ],
    })
  })

  it('breaks display-name ties deterministically by id', () => {
    const payload = {
      data: {
        ZephyrTwo: {
          id: 'ZephyrTwo',
          key: '910',
          name: 'Mirage',
          tags: ['Assassin'],
        },
        ZephyrOne: {
          id: 'ZephyrOne',
          key: '911',
          name: 'Mirage',
          tags: ['Mage'],
        },
      },
    }

    const result = parseChampions(payload, '99.1.1')

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Expected valid champion payload')
    expect(result.value.map((champion) => champion.id)).toEqual([
      'ZephyrOne',
      'ZephyrTwo',
    ])
  })

  it('rejects an empty version string', () => {
    expect(parseChampions(makeChampionPayload(), '')).toEqual({
      ok: false,
      error: { code: 'InvalidResponse' },
    })
    expect(parseChampions(makeChampionPayload(), '   ')).toEqual({
      ok: false,
      error: { code: 'InvalidResponse' },
    })
  })

  it('rejects non-object payloads and missing or empty data records', () => {
    const invalidError = { ok: false, error: { code: 'InvalidResponse' } }

    expect(parseChampions(null, '99.1.1')).toEqual(invalidError)
    expect(parseChampions('not-an-object', '99.1.1')).toEqual(invalidError)
    expect(parseChampions([], '99.1.1')).toEqual(invalidError)
    expect(parseChampions({}, '99.1.1')).toEqual(invalidError)
    expect(parseChampions({ data: null }, '99.1.1')).toEqual(invalidError)
    expect(parseChampions({ data: [] }, '99.1.1')).toEqual(invalidError)
    expect(parseChampions({ data: {} }, '99.1.1')).toEqual(invalidError)
  })

  it('rejects champion entries with missing or invalid id or name fields', () => {
    const invalidError = { ok: false, error: { code: 'InvalidResponse' } }

    expect(
      parseChampions({ data: { Broken: null } }, '99.1.1'),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        { data: { Broken: { id: '', name: 'Ashpaw', tags: ['Marksman'] } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        { data: { Broken: { id: 901, name: 'Ashpaw', tags: ['Marksman'] } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        { data: { Broken: { id: 'Ashpaw', name: '   ', tags: ['Marksman'] } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
  })

  it('rejects champion entries with missing or malformed tags', () => {
    const invalidError = { ok: false, error: { code: 'InvalidResponse' } }

    expect(
      parseChampions(
        { data: { Broken: { id: 'Ashpaw', name: 'Ashpaw' } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        { data: { Broken: { id: 'Ashpaw', name: 'Ashpaw', tags: null } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        { data: { Broken: { id: 'Ashpaw', name: 'Ashpaw', tags: 'Fighter' } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        { data: { Broken: { id: 'Ashpaw', name: 'Ashpaw', tags: [123] } } },
        '99.1.1',
      ),
    ).toEqual(invalidError)
    expect(
      parseChampions(
        {
          data: {
            Broken: { id: 'Ashpaw', name: 'Ashpaw', tags: ['Fighter', '   '] },
          },
        },
        '99.1.1',
      ),
    ).toEqual(invalidError)
  })
})
