import { describe, expect, it } from 'vitest'
import { normalizeChampionName } from './championName'

describe('normalizeChampionName', () => {
  it('lowercases letters and strips spaces, straight apostrophes, curly apostrophes, and periods', () => {
    expect(normalizeChampionName('Dr. Quill')).toBe('drquill')
    expect(normalizeChampionName("Vel'Ora")).toBe('velora')
    expect(normalizeChampionName('Zeph’Ra')).toBe('zephra')
    expect(normalizeChampionName('Vael‘Kor')).toBe('vaelkor')
    expect(normalizeChampionName('  Korvan   IV  ')).toBe('korvaniv')
  })

  it('returns an empty string when input contains only whitespace and stripped punctuation', () => {
    expect(normalizeChampionName('')).toBe('')
    expect(normalizeChampionName(" \t\n ' ’ ‘ ... ")).toBe('')
  })
})
