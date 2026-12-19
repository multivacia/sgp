/**
 * Dias úteis da fábrica: segunda a sexta, exceto feriados ativos (`operational_holidays`).
 * Funções puras sobre datas UTC à meia-noite (YYYY-MM-DD), sem I/O.
 */

export type HolidaySet = ReadonlySet<string>

export const NO_HOLIDAYS: HolidaySet = new Set<string>()

const MS_PER_DAY = 86_400_000

export function isoDateOfUtc(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function isWeekendUtc(d: Date): boolean {
  const day = d.getUTCDay()
  return day === 0 || day === 6
}

export function isBusinessDayUtc(d: Date, holidays: HolidaySet = NO_HOLIDAYS): boolean {
  return !isWeekendUtc(d) && !holidays.has(isoDateOfUtc(d))
}

/** Próximo dia útil igual ou posterior a `d`. */
export function nextBusinessDayOnOrAfterUtc(d: Date, holidays: HolidaySet = NO_HOLIDAYS): Date {
  let cur = new Date(d.getTime())
  // Limite defensivo: nenhum calendário real tem um ano inteiro sem dia útil.
  for (let i = 0; i < 366 && !isBusinessDayUtc(cur, holidays); i += 1) {
    cur = new Date(cur.getTime() + MS_PER_DAY)
  }
  return cur
}

/** Primeiro dia útil estritamente após `d`. */
export function nextBusinessDayAfterUtc(d: Date, holidays: HolidaySet = NO_HOLIDAYS): Date {
  return nextBusinessDayOnOrAfterUtc(new Date(d.getTime() + MS_PER_DAY), holidays)
}
