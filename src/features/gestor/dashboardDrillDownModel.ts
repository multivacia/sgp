import type { ConveyorProgressItem } from '../../domain/conveyor-progress/conveyorProgress.types'
import { formatWorkDateFromEntryAt, operationalDateOf } from '../../domain/operational/workDate'
import type { DashboardDateRange } from '../../lib/dashboard/dashboardDateRange'

export type DrillNode = {
  id: string
  name: string
  kind: 'Esteira' | 'Tarefa' | 'Setor' | 'Atividade' | 'Apontamento'
  planned: number | null
  realized: number
  inPeriod: number
  remaining: number | null
  exceeded: number | null
  subtitle?: string
  children: DrillNode[]
}

const activityStatus: Record<string, string> = {
  PENDING: 'Pendente', IN_PROGRESS: 'Em andamento', BLOCKED: 'Bloqueada',
  COMPLETED: 'Concluída', REOPENED: 'Reaberta', ABORTED: 'Dispensada',
}

function group(id: string, name: string, kind: DrillNode['kind'], children: DrillNode[], subtitle?: string): DrillNode {
  return {
    id, name, kind, subtitle, children,
    planned: children.reduce((sum, n) => sum + (n.planned ?? 0), 0),
    realized: children.reduce((sum, n) => sum + n.realized, 0),
    inPeriod: children.reduce((sum, n) => sum + n.inPeriod, 0),
    remaining: children.reduce((sum, n) => sum + (n.remaining ?? 0), 0),
    exceeded: children.reduce((sum, n) => sum + (n.exceeded ?? 0), 0),
  }
}

/** Saldo positivo por atividade, sem compensar excedentes. Concluídas/dispensadas não têm saldo pendente. */
export function buildDashboardDrillNodes(items: ConveyorProgressItem[], range: DashboardDateRange): DrillNode[] {
  return items.map(c => group(c.conveyorId,
    [c.conveyorCode, c.conveyorName].filter(Boolean).join(' — '), 'Esteira',
    c.tasks.map(t => group(t.taskId, t.taskName, 'Tarefa',
      t.sectors.map(s => group(s.sectorId, s.sectorName, 'Setor',
        s.activities.map(a => {
          const children: DrillNode[] = a.timeEntries.map(e => {
            const day = operationalDateOf(new Date(e.entryDate))
            return {
              id: e.timeEntryId, name: e.collaboratorName, kind: 'Apontamento',
              subtitle: formatWorkDateFromEntryAt(e.entryDate), planned: null,
              realized: e.durationMinutes, inPeriod: day >= range.startDate && day <= range.endDate ? e.durationMinutes : 0,
              remaining: null, exceeded: null, children: [],
            }
          })
          const aborted = a.status === 'ABORTED'
          return {
            id: a.activityId, name: a.activityName, kind: 'Atividade',
            subtitle: [activityStatus[a.status] ?? a.status, a.collaboratorName].filter(Boolean).join(' · '),
            planned: aborted ? 0 : a.plannedMinutes, realized: a.realizedMinutes,
            inPeriod: children.reduce((sum, e) => sum + e.inPeriod, 0),
            remaining: aborted || a.status === 'COMPLETED' ? 0 : Math.max(0, a.plannedMinutes - a.realizedMinutes),
            exceeded: aborted ? 0 : Math.max(0, a.realizedMinutes - a.plannedMinutes), children,
          }
        })))))))
}

export function visibleDrillRows(nodes: DrillNode[], expanded: ReadonlySet<string>, depth = 0): Array<{ node: DrillNode; depth: number }> {
  return nodes.flatMap(node => [{ node, depth }, ...(expanded.has(node.id) ? visibleDrillRows(node.children, expanded, depth + 1) : [])])
}

export function expandableDrillIds(nodes: DrillNode[]): string[] {
  return nodes.flatMap(n => n.children.length ? [n.id, ...expandableDrillIds(n.children)] : [])
}
