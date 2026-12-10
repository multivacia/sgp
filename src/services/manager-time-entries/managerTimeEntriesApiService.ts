import { requestJson } from '../../lib/api/client'

const BASE = '/api/v1/manager-time-entries'

export type ManagedTimeEntry = {
  id: string
  kind: 'CONVEYOR' | 'EXTRA'
  workDate: string
  conveyorId: string | null
  osCode: string | null
  conveyorName: string | null
  stepNodeId: string | null
  activity: string
  minutes: number
  executedQuantity: number | null
  notes: string | null
  updatedAt: string
  origin: 'WEB' | 'PRODUCTION' | null
  activityStatus: string | null
  activityCompletedAt: string | null
  conveyorStatus: string | null
}

export type ManagedTimeEntryQuery = {
  collaboratorId: string
  from: string
  to: string
  os: string
}

export function listManagedTimeEntryCollaborators() {
  return requestJson<{ id: string; fullName: string }[]>('GET', BASE + '/collaborators')
}

export function listManagedTimeEntries(query: ManagedTimeEntryQuery, offset: number) {
  const params = new URLSearchParams({ ...query, offset: String(offset) })
  return requestJson<{ items: ManagedTimeEntry[]; hasMore: boolean }>('GET', BASE + '?' + params.toString())
}

export function patchManagedExtraTimeEntry(
  id: string,
  body: { expectedUpdatedAt: string; minutes: number; reason: string },
) {
  return requestJson<{ id: string }>('PATCH', BASE + '/extra/' + encodeURIComponent(id), { body })
}

export type ManagedActivityAction = 'KEEP_COMPLETED' | 'REOPEN'

export function deleteManagedTimeEntry(
  row: ManagedTimeEntry,
  reason: string,
  activityAction?: ManagedActivityAction,
) {
  const body = { expectedUpdatedAt: row.updatedAt, reason: reason.trim() }
  if (row.kind === 'EXTRA') {
    return requestJson<{ deleted: boolean; id: string; activityReopened?: boolean }>('DELETE', BASE + '/extra/' + encodeURIComponent(row.id), { body })
  }
  if (!row.conveyorId || !row.stepNodeId) throw new Error('Apontamento sem vínculo com a atividade.')
  const path = [row.conveyorId, row.stepNodeId, row.id].map(encodeURIComponent).join('/')
  return requestJson<{ deleted: boolean; id: string; activityReopened?: boolean }>('DELETE', BASE + '/conveyor/' + path, {
    body: { ...body, ...(activityAction ? { activityAction, expectedCompletedAt: row.activityCompletedAt } : {}) },
  })
}
