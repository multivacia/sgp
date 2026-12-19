import { describe, expect, it } from 'vitest'
import {
  formatOperationalHolidayDate,
  isOperationalHolidayOnWeekend,
} from './operationalHolidays'

describe('operationalHolidays', () => {
  it('formata a data com o dia da semana', () => {
    expect(formatOperationalHolidayDate('2026-12-09')).toBe('09/12/2026 · quarta')
    expect(formatOperationalHolidayDate('2027-02-02')).toBe('02/02/2027 · terça')
    expect(formatOperationalHolidayDate('xx')).toBe('xx')
  })

  it('sinaliza feriado que cai no fim de semana', () => {
    expect(isOperationalHolidayOnWeekend('2027-05-01')).toBe(true)
    expect(isOperationalHolidayOnWeekend('2026-12-09')).toBe(false)
  })
})
