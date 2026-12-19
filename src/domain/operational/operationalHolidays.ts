/** Feriados da fábrica (feriados-dias-uteis). Dia útil = seg–sex, exceto feriados ativos. */
export type OperationalHolidayKind = 'NACIONAL' | 'ESTADUAL' | 'MUNICIPAL' | 'FACULTATIVO'

export type OperationalHoliday = {
  id: string
  /** YYYY-MM-DD */
  holidayDate: string
  description: string
  kind: OperationalHolidayKind
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type OperationalHolidayStatusFilter = 'active' | 'inactive' | 'all'

export type OperationalHolidayInput = {
  holidayDate: string
  description: string
  kind: OperationalHolidayKind
  isActive: boolean
}

export const OPERATIONAL_HOLIDAY_KIND_LABEL: Record<OperationalHolidayKind, string> = {
  NACIONAL: 'Nacional',
  ESTADUAL: 'Estadual',
  MUNICIPAL: 'Municipal',
  FACULTATIVO: 'Ponto facultativo',
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const

/** "09/12/2026 · quarta" */
export function formatOperationalHolidayDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  const weekday = WEEKDAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()]
  return `${m[3]}/${m[2]}/${m[1]} · ${weekday}`
}

/** Feriado em sábado ou domingo não muda os dias úteis — útil como aviso na tela. */
export function isOperationalHolidayOnWeekend(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return false
  const day = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()
  return day === 0 || day === 6
}
