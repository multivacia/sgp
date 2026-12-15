import { requestJson } from '../../lib/api/client'
import { getApiBaseUrl } from '../../lib/api/env'
import { ApiError, parseErrorEnvelope } from '../../lib/api/apiErrors'

const BASE = '/api/v1/management/production-pending'
export type PendingQuery = { os: string; status: string; allocation: string }
type Totals = { count: number; minutes: number; unassignedMinutes: number }
export type PendingReport = {
  generatedAt: string; query: PendingQuery; totals: Totals
  activeCollaborators: { id: string; name: string }[]
  conveyors: (Totals & { id: string; os: string; name: string; status: string })[]
  tasks: (Totals & { conveyorId: string; taskId: string; os: string; task: string })[]
  people: (Totals & { key: string; name: string; byOs: Record<string, number> })[]
  items: {
    conveyorId: string; osCode: string | null; conveyorName: string; activityId: string; task: string; sector: string; activity: string
    activityStatus: string | null; plannedMinutes: number; realizedMinutes: number; remainingMinutes: number
    allocation: 'ASSIGNED' | 'UNASSIGNED' | 'MULTIPLE'; collaborator: string; assignees: { id: string; name: string }[]
  }[]
}
const params = (query: PendingQuery) => new URLSearchParams(query).toString()
export function fetchProductionPending(query: PendingQuery) {
  return requestJson<PendingReport>('GET', BASE + '?' + params(query))
}
export async function exportProductionPending(query: PendingQuery) {
  const res = await fetch((getApiBaseUrl() || '') + BASE + '/export.xlsx?' + params(query), { credentials: 'include' })
  if (!res.ok) {
    const parsed = await res.json().catch(() => null)
    const { message, code, errorRef, correlationId, category, severity, details } = parseErrorEnvelope(parsed, res.status)
    throw new ApiError(message, res.status, { code, errorRef, correlationId, category, severity, details })
  }
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = 'Bravo_Pendencias_Consolidadas.xlsx'
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}
