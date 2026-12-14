import { describe, expect, it } from 'vitest'
import { matchesBacklogPlannedPeriod, resolveBacklogRowPlannedDates } from './backlogPlannedPeriod'
import { computeOperationalPanelKpis } from './operationalBuckets'
import type { BacklogPlannedPeriod } from './backlogUrlParams'

const month: BacklogPlannedPeriod = { mode: 'month', startDate: '2026-12-01', endDate: '2026-12-31' }
const now = new Date('2026-12-14T15:00:00Z')
const rows = [
  { status: 'em_andamento' as const, plannedStartDate: '2026-12-01', plannedEndDate: '2026-12-20' },
  { status: 'em_andamento' as const, plannedStartDate: '2026-11-15', plannedEndDate: '2026-12-20' },
  { status: 'a_iniciar' as const, plannedStartDate: '2026-11-10', plannedEndDate: '2026-11-30' },
  { status: 'finalizada' as const, plannedStartDate: '2026-11-20', plannedEndDate: '2026-11-30', completedAt: '2026-12-05T15:00:00Z' },
  { status: 'a_iniciar' as const, plannedStartDate: '2027-01-05', plannedEndDate: '2027-01-15' },
  { status: 'em_elaboracao' as const, plannedStartDate: null, plannedEndDate: null },
]
describe('recorte do Painel Operacional', () => {
  it('inclui anteriores abertas, sem prazo e finalizadas no mês; exclui início futuro', () => {
    expect(rows.map(r => matchesBacklogPlannedPeriod(r, month, 'operacional'))).toEqual([true, true, true, true, false, true])
  })
  it('preserva o recorte automático e usa interseção no período manual', () => {
    expect(matchesBacklogPlannedPeriod(rows[2], month, 'historico')).toBe(false)
    expect(rows.map(r => matchesBacklogPlannedPeriod(r, { ...month, mode: 'custom' }, 'operacional'))).toEqual([true, true, false, false, false, false])
    expect(matchesBacklogPlannedPeriod(rows[4], { mode: 'custom', startDate: '', endDate: '' }, 'operacional')).toBe(true)
  })
  it('recalcula cards com as esteiras que atravessam o período manual', () => {
    const manual = { ...month, mode: 'custom' as const }
    const filtered = rows.filter(r => matchesBacklogPlannedPeriod(r, manual, 'operacional'))
    const counts = computeOperationalPanelKpis(filtered, now)
    expect(counts.emExecucao).toBe(2)
    expect(Object.values(counts).reduce((sum, v) => sum + v, 0)).toBe(filtered.length)
  })
  it('calcula indicadores sobre todos os registros filtrados, não sobre a página', () => {
    const filtered = rows.filter(r => matchesBacklogPlannedPeriod(r, month, 'operacional'))
    const counts = computeOperationalPanelKpis(filtered, now)
    expect(Object.values(counts).reduce((sum, v) => sum + v, 0)).toBe(filtered.length)
    expect(counts.emExecucao).toBe(2)
    expect(counts.emAtraso).toBe(1)
    const selected = computeOperationalPanelKpis(filtered.filter(r => r.status === 'finalizada'), now)
    expect(selected.finalizadas).toBe(1)
    expect(selected.emExecucao).toBe(0)
    expect(selected.emAtraso).toBe(0)
  })
})


describe('datas exibidas na listagem', () => {
  it('utiliza datas civis nativas e preserva ausência de prazo', () => {
    expect(resolveBacklogRowPlannedDates({
      plannedStartDate: '2026-12-07', plannedEndDate: '2026-12-15', estimatedDeadline: '15 dias',
    })).toEqual({ start: '2026-12-07', end: '2026-12-15' })
    expect(resolveBacklogRowPlannedDates({
      plannedStartDate: null, plannedEndDate: null, estimatedDeadline: '2026-12-15',
    })).toEqual({ start: '', end: '' })
  })
  it('mantém compatibilidade com mocks sem colunas nativas', () => {
    expect(resolveBacklogRowPlannedDates({ estimatedDeadline: 'Início previsto: 2026-12-07T00:00:01 · Fim previsto: 2026-12-15T23:59:59' }))
      .toEqual({ start: '2026-12-07', end: '2026-12-15' })
  })
})
