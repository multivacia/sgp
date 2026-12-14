import { matchesPlannedDateFilters, resolveWizardPlannedDates } from '../../features/esteiras/conveyorBasicDataExtras'
import type { BacklogRow } from '../../mocks/backlog'
import { completedAtWithinPeriod, type BacklogPlannedPeriod, type BacklogTabValue } from './backlogUrlParams'

type PeriodRow = Pick<BacklogRow, 'status' | 'plannedStartDate' | 'plannedEndDate' | 'estimatedDeadline' | 'completedAt'>

/** Fonte compartilhada da listagem e dos filtros; NULL nativo não recorre ao legado. */
export function resolveBacklogRowPlannedDates(
  row: Pick<BacklogRow, 'plannedStartDate' | 'plannedEndDate' | 'estimatedDeadline'>,
): { start: string; end: string } {
  return row.plannedStartDate !== undefined || row.plannedEndDate !== undefined
    ? { start: row.plannedStartDate ?? '', end: row.plannedEndDate ?? '' }
    : resolveWizardPlannedDates(row.estimatedDeadline)
}

/** O mês automático inclui a carteira anterior ainda aberta; recortes manuais usam interseção inclusiva. */
export function matchesBacklogPlannedPeriod(
  row: PeriodRow, period: BacklogPlannedPeriod, tab: BacklogTabValue,
): boolean {
  const { startDate, endDate, mode } = period
  if (!startDate && !endDate) return true
  const { start, end } = resolveBacklogRowPlannedDates(row)
  if (mode === 'custom') return matchesPlannedDateFilters(start, end, startDate, endDate)

  const operational = tab === 'operacional'
  const closed = row.status === 'finalizada' || row.status === 'cancelada'
  if (operational && !closed) {
    // Não esconder trabalho aberto sem prazo nem o que ficou pendente de meses anteriores.
    // Uma esteira em execução sem início informado não deve sumir por ter fim futuro.
    if (row.status === 'em_andamento' && !start) return true
    const firstKnown = start || end
    return !firstKnown || firstKnown <= endDate
  }
  if (row.status === 'finalizada' && completedAtWithinPeriod(row.completedAt, period)) return true
  // O backend já separa canceladas do mês atual/retorno manual na aba operacional.
  if (operational && row.status === 'cancelada') return true
  // Interseção inclusiva do prazo planejado com o mês, inclusive prazos parciais.
  if (!start && !end) return false
  return (start || end) <= endDate && (end || start) >= startDate
}
