/** Datas civis obrigatórias na criação e edição; compatibilidade com o trigger 0055. */
function civilDate(value: string | null | undefined): string | null {
  const raw = value?.trim() ?? ''
  const iso = /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(raw)
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw)
  const ymd = iso?.[1] ?? (br ? br[3] + '-' + br[2].padStart(2,'0') + '-' + br[1].padStart(2,'0') : '')
  if (!ymd) return null
  const [y,m,d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y,m-1,d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m-1 && dt.getUTCDate() === d ? ymd : null
}

export function validateConveyorPlannedDates(start: string | null | undefined, end: string | null | undefined): string | null {
  if (!start?.trim()) return 'Informe a data de início previsto da esteira.'
  const s = civilDate(start)
  if (!s) return 'Informe uma data de início previsto válida.'
  if (!end?.trim()) return 'Informe a data de fim previsto da esteira.'
  const e = civilDate(end)
  if (!e) return 'Informe uma data de fim previsto válida.'
  if (s > e) return 'O início previsto não pode ser posterior ao fim previsto.'
  return null
}

export function parseConveyorPlannedDeadline(raw: string | null | undefined) {
  const value = raw?.trim() ?? ''
  const start = /In[ií]cio previsto:\s*([^·•|]+)/i.exec(value)?.[1]?.trim()
  const end = /Fim previsto:\s*([^·•|]+)/i.exec(value)?.[1]?.trim()
  const error = validateConveyorPlannedDates(start, end)
  return { error, start: civilDate(start), end: civilDate(end) }
}
