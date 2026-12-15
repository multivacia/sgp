import type { ConveyorProgressResponse } from '../../domain/conveyor-progress/conveyorProgress.types'
import type { PendingReport } from '../production-pending/productionPendingApiService'
import { requestJson } from '../../lib/api/client'
import { getApiBaseUrl } from '../../lib/api/env'
import { ApiError, parseErrorEnvelope } from '../../lib/api/apiErrors'

export type ProductionOverviewResponse = { generatedAt: string; progress: ConveyorProgressResponse; pending: PendingReport }
export type ProductionOverviewParams = { search?: string; operationalStatus?: string; plannedStartFrom?: string; plannedEndTo?: string; timeEntryFrom?: string; timeEntryTo?: string; collaboratorId?: string; onlyExceeded?: boolean; allocation?: string }
const BASE = '/api/v1/management/production-overview'
export function overviewQueryString(filters: ProductionOverviewParams) {
  const qs = new URLSearchParams()
  for (const [key,value] of Object.entries(filters)) if (value !== undefined && value !== '') qs.set(key,String(value))
  return qs.toString()
}
export function fetchProductionOverview(filters: ProductionOverviewParams) {
  return requestJson<ProductionOverviewResponse>('GET', BASE + '?' + overviewQueryString(filters))
}
export async function exportProductionOverview(filters: ProductionOverviewParams) {
  const res = await fetch((getApiBaseUrl() || '') + BASE + '/export.xlsx?' + overviewQueryString(filters), { credentials: 'include' })
  if (!res.ok) {
    const parsed = await res.json().catch(() => null)
    const { message, code, errorRef, correlationId, category, severity, details } = parseErrorEnvelope(parsed, res.status)
    throw new ApiError(message, res.status, { code, errorRef, correlationId, category, severity, details })
  }
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url; a.download = 'SGP_Evolucao_e_Pendencias.xlsx'
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}
