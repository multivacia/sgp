import { describe, expect, it } from 'vitest'
import {
  createOperationalHolidayBodySchema,
  listOperationalHolidaysQuerySchema,
  updateOperationalHolidayBodySchema,
} from '../modules/operational-settings/operational-holidays.schemas.js'

describe('operational-holidays — validação', () => {
  it('aceita feriado válido e normaliza a descrição', () => {
    expect(
      createOperationalHolidayBodySchema.parse({
        holidayDate: '2027-02-02',
        description: '  Nossa Senhora da Candelária  ',
        kind: 'MUNICIPAL',
      }),
    ).toEqual({ holidayDate: '2027-02-02', description: 'Nossa Senhora da Candelária', kind: 'MUNICIPAL' })
  })

  it('rejeita data inexistente, formato inválido, tipo desconhecido e descrição vazia', () => {
    const base = { holidayDate: '2027-02-02', description: 'X', kind: 'NACIONAL' }
    expect(createOperationalHolidayBodySchema.safeParse({ ...base, holidayDate: '2027-02-30' }).success).toBe(false)
    expect(createOperationalHolidayBodySchema.safeParse({ ...base, holidayDate: '02/02/2027' }).success).toBe(false)
    expect(createOperationalHolidayBodySchema.safeParse({ ...base, kind: 'BANCARIO' }).success).toBe(false)
    expect(createOperationalHolidayBodySchema.safeParse({ ...base, description: '   ' }).success).toBe(false)
  })

  it('edição parcial e filtro por ano/situação', () => {
    expect(updateOperationalHolidayBodySchema.parse({ isActive: false })).toEqual({ isActive: false })
    expect(listOperationalHolidaysQuerySchema.parse({ year: '2027' })).toEqual({ year: 2027, status: 'all' })
  })
})
