import { describe, expect, it } from 'vitest'
import {
  isBusinessDayUtc,
  nextBusinessDayAfterUtc,
  nextBusinessDayOnOrAfterUtc,
} from '../shared/businessDays.js'

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`)
const iso = (x: Date) => x.toISOString().slice(0, 10)

describe('businessDays — segunda a sexta, fora dos feriados ativos', () => {
  const holidays = new Set(['2026-12-09', '2026-12-25', '2027-01-01'])

  it('fim de semana e feriado não são dias úteis', () => {
    expect(isBusinessDayUtc(d('2026-12-08'), holidays)).toBe(true)
    expect(isBusinessDayUtc(d('2026-12-09'), holidays)).toBe(false)
    expect(isBusinessDayUtc(d('2026-12-12'), holidays)).toBe(false)
    expect(isBusinessDayUtc(d('2026-12-09'))).toBe(true)
  })

  it('pula feriado e fim de semana em sequência', () => {
    // 25/12 (sexta) feriado → 26 e 27 fim de semana → 28/12 (segunda)
    expect(iso(nextBusinessDayOnOrAfterUtc(d('2026-12-25'), holidays))).toBe('2026-12-28')
    // 31/12 (quinta) → 01/01 (sexta, feriado) → 04/01 (segunda)
    expect(iso(nextBusinessDayAfterUtc(d('2026-12-31'), holidays))).toBe('2027-01-04')
    expect(iso(nextBusinessDayAfterUtc(d('2026-12-08'), holidays))).toBe('2026-12-10')
  })
})
