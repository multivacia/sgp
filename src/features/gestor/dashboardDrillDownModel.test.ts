import { describe, expect, it } from 'vitest'
import { buildDashboardDrillNodes, expandableDrillIds, visibleDrillRows } from './dashboardDrillDownModel'
import type { ConveyorProgressItem } from '../../domain/conveyor-progress/conveyorProgress.types'
const range = { startDate: '2026-12-10', endDate: '2026-12-10' }
const metrics = { plannedMinutes: 60, realizedMinutes: 0, remainingMinutes: 60, exceededMinutes: 0, progressPercent: 0 }
const efficiency = { status: null, efficiencyPct: null, deviationMinutes: null, deviationPct: null, classification: null, notStartedCount: 0, withoutPlannedTimeCount: 0, completedWithoutTimeCount: 0, partialCount: 0, includedInCalculationCount: 0 }
const activityEfficiency = { status: 'NAO_INICIADA' as const, efficiencyPct: null, deviationMinutes: null, deviationPct: null, classification: null, isPartial: false, includedInCalculation: false }
const activity = { ...metrics, activityId: 'a', activityName: 'Costura', status: 'PENDING', timeEfficiency: activityEfficiency, timeEntries: [] }
const items: ConveyorProgressItem[] = [{
  ...metrics, conveyorId: 'c', conveyorName: 'OS 1', operationalStatus: 'EM_ANDAMENTO', timeEfficiency: efficiency,
  tasks: [{ ...metrics, taskId: 't', taskName: 'Tarefa', timeEfficiency: efficiency, sectors: [{
    ...metrics, sectorId: 's', sectorName: 'Setor', timeEfficiency: efficiency, activities: [
      activity,
      { ...activity, activityId: 'b', realizedMinutes: 100, timeEntries: [{ timeEntryId: 'e', entryDate: '2026-12-11T02:00:00Z', collaboratorName: 'João', durationMinutes: 100 }] },
      { ...activity, activityId: 'd', status: 'COMPLETED' },
      { ...activity, activityId: 'f', status: 'ABORTED' },
    ],
  }] }],
}]
describe('Dashboard drill-down model', () => {
  it('mantém saldos positivos e excedentes separados e conta período civil em SP', () => {
    const [root] = buildDashboardDrillNodes(items, range)
    expect(root).toMatchObject({ planned: 180, realized: 100, remaining: 60, exceeded: 40, inPeriod: 100 })
  })
  it('expande níveis independentemente e chega ao apontamento', () => {
    const nodes = buildDashboardDrillNodes(items, range)
    expect(visibleDrillRows(nodes, new Set()).map(r => r.node.id)).toEqual(['c'])
    expect(visibleDrillRows(nodes, new Set(['c'])).map(r => r.node.id)).toEqual(['c', 't'])
    expect(visibleDrillRows(nodes, new Set(expandableDrillIds(nodes))).map(r => r.node.id)).toEqual(['c','t','s','a','b','e','d','f'])
  })
})
