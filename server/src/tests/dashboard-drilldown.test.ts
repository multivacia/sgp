import { describe, expect, it } from 'vitest'
import { filterDashboardDrillConveyors, countDashboardOperationalDrillScopes } from '../modules/dashboard/dashboard-drilldown.service.js'

const rows = [
  { id: '1', name: 'A', code: 'OS 1', operational_status: 'EM_ANDAMENTO', estimated_deadline: '2026-01-01' },
  { id: '2', name: 'B', code: 'OS 2', operational_status: 'A_INICIAR', estimated_deadline: '2027-01-01' },
  { id: '3', name: 'C', code: 'OS 3', operational_status: 'FINALIZADA', estimated_deadline: '2026-01-01' },
  { id: '4', name: 'D', code: 'OS 4', operational_status: 'FINALIZADA', estimated_deadline: null },
  { id: '5', name: 'E', code: 'OS 5', operational_status: 'CANCELADA', estimated_deadline: null },
  { id: '6', name: 'F', code: 'OS 6', operational_status: 'EM_ANDAMENTO', estimated_deadline: '2027-01-01' },
  { id: '7', name: 'G', code: 'OS 7', operational_status: 'A_INICIAR', estimated_deadline: '2026-01-01' },
]
const now = new Date('2026-12-10T12:00:00-03:00')
const completed = new Set(['3'])
const ids = (view: 'operational' | 'executive', scope: Parameters<typeof filterDashboardDrillConveyors>[2]) =>
  filterDashboardDrillConveyors(rows, view, scope, completed, now).map(r => r.id)
describe('Dashboard drill-down', () => {
  it('atrasadas não se repetem na execução operacional', () => {
    expect(ids('operational', 'em_atraso')).toEqual(['1', '7'])
    expect(ids('operational', 'a_iniciar')).toEqual(['2'])
    expect(ids('operational', 'em_andamento')).toEqual(['6'])
  })
  it('resumo separa os estados e corresponde exatamente ao detalhamento', () => {
    const counts = countDashboardOperationalDrillScopes(rows, now)
    expect(counts.a_iniciar).toBe(1)
    expect(counts.em_andamento).toBe(1)
    expect(counts.em_atraso).toBe(2)
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(rows.length)
    for (const scope of Object.keys(counts) as (keyof typeof counts)[]) {
      expect(ids('operational', scope)).toHaveLength(counts[scope])
    }
  })
  it('ativas incluem atraso e excluem finalizadas e canceladas', () => {
    expect(ids('executive', 'ativas')).toEqual(['1', '2', '6', '7'])
  })
  it('somente conclusão gerencial respeita a janela de conclusão', () => {
    expect(ids('operational', 'finalizadas')).toEqual(['3', '4'])
    expect(ids('executive', 'finalizadas')).toEqual(['3'])
    expect(ids('operational', 'canceladas')).toEqual(['5'])
  })
})


it('classifica pelo fim previsto estruturado, inclusive na virada UTC/SP', () => {
  const row = { id: 'native', name: 'OS', code: null, operational_status: 'A_INICIAR', estimated_deadline: 'texto legado', planned_end_date: '2026-12-10' }
  const beforeMidnight = new Date('2026-12-11T01:00:00Z')
  const afterMidnight = new Date('2026-12-11T03:00:00Z')
  expect(filterDashboardDrillConveyors([row], 'operational', 'a_iniciar', new Set<string>(), beforeMidnight)).toHaveLength(1)
  expect(filterDashboardDrillConveyors([row], 'operational', 'em_atraso', new Set<string>(), afterMidnight)).toHaveLength(1)
  expect(filterDashboardDrillConveyors([{ ...row, planned_end_date: null }], 'operational', 'em_atraso', new Set<string>(), afterMidnight)).toHaveLength(0)
})
