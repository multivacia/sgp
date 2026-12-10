import { describe, expect, it } from 'vitest'
import { filterDashboardDrillConveyors } from '../modules/dashboard/dashboard-drilldown.service.js'

const rows = [
  { id: '1', name: 'A', code: 'OS 1', operational_status: 'EM_ANDAMENTO', estimated_deadline: '2026-01-01' },
  { id: '2', name: 'B', code: 'OS 2', operational_status: 'A_INICIAR', estimated_deadline: '2027-01-01' },
  { id: '3', name: 'C', code: 'OS 3', operational_status: 'FINALIZADA', estimated_deadline: '2026-01-01' },
  { id: '4', name: 'D', code: 'OS 4', operational_status: 'FINALIZADA', estimated_deadline: null },
  { id: '5', name: 'E', code: 'OS 5', operational_status: 'CANCELADA', estimated_deadline: null },
]
const now = new Date('2026-12-10T12:00:00-03:00')
const completed = new Set(['3'])
const ids = (view: 'operational' | 'executive', scope: Parameters<typeof filterDashboardDrillConveyors>[2]) =>
  filterDashboardDrillConveyors(rows, view, scope, completed, now).map(r => r.id)
describe('Dashboard drill-down', () => {
  it('atrasadas não se repetem na execução operacional', () => {
    expect(ids('operational', 'em_atraso')).toEqual(['1'])
    expect(ids('operational', 'em_execucao')).toEqual(['2'])
  })
  it('ativas incluem atraso e excluem finalizadas e canceladas', () => {
    expect(ids('executive', 'ativas')).toEqual(['1', '2'])
  })
  it('somente conclusão gerencial respeita a janela de conclusão', () => {
    expect(ids('operational', 'finalizadas')).toEqual(['3', '4'])
    expect(ids('executive', 'finalizadas')).toEqual(['3'])
    expect(ids('operational', 'canceladas')).toEqual(['5'])
  })
})
