import { ApiError } from '../../lib/api/apiErrors'
import {
  productionRequestJson,
  productionRequestJsonEnvelope,
} from '../../lib/production/productionApiClient'
import { getProductionKioskToken } from '../../lib/api/env'
import type {
  ProductionCollaboratorSummary,
  ProductionCollaboratorsList,
  ProductionExtraTimeEntry,
  ProductionExtraTimeEntryDescriptionOption,
  ProductionExtraTimeEntryPayload,
  ProductionSession,
  ProductionTimeEntryPayload,
  ProductionTimeEntryResult,
  ProductionUnassignedTimeEntryPayload,
  ProductionWorkQueueResponse,
} from '../../domain/production/production.types'
import type { TimeEntryCandidateItem } from '../../domain/my-activities/my-activities.types'
import type {
  KioskV2ConveyorDetail,
  KioskV2ConveyorSummary,
} from '../../domain/production/kioskV2.types'

const BASE = '/api/v1/production'

export const PRODUCTION_LIST_EMPTY_MESSAGE =
  'Nenhum colaborador ativo encontrado no cadastro operacional.'

export const PRODUCTION_CHANGE_PIN_ERROR_MESSAGE =
  'Não foi possível alterar o PIN agora. Tente novamente.'

export const PRODUCTION_DEFAULT_PIN_MESSAGE =
  'Escolha um PIN diferente do PIN inicial padrão.'

const CREDENTIAL_STATUSES = new Set([
  'READY',
  'NEEDS_INITIAL_PIN',
  'LOCKED',
  'DISABLED',
])

export const PRODUCTION_LIST_ERROR_MESSAGE =
  'Não foi possível carregar os colaboradores.'

export const PRODUCTION_LIST_KIOSK_MESSAGE =
  'Este dispositivo não está autorizado para o modo produção.'

export const PRODUCTION_PIN_INVALID_MESSAGE =
  'PIN inválido ou acesso não habilitado.'

export const PRODUCTION_LOGIN_ERROR_MESSAGE =
  'Não foi possível entrar agora. Tente novamente.'

const KIOSK_REQUIRED_CODE = 'PRODUCTION_KIOSK_REQUIRED'

/** Retorna os headers de kiosk quando configurados. */
function kioskHeaders(): Record<string, string> {
  const token = getProductionKioskToken()
  if (!token) return {}
  return { 'X-SGP-Kiosk-Token': token }
}

const PIN_INVALID_CODES = new Set([
  'PRODUCTION_PIN_INVALID',
  'PRODUCTION_ACCESS_DISABLED',
  'PRODUCTION_AUTH_INVALID',
])

const LOGIN_RETRY_CODES = new Set([
  'PRODUCTION_PIN_LOCKED',
  'NETWORK_ERROR',
])

function assertCollaboratorSummary(
  raw: unknown,
  label: string,
): ProductionCollaboratorSummary {
  if (
    !raw ||
    typeof raw !== 'object' ||
    typeof (raw as ProductionCollaboratorSummary).id !== 'string'
  ) {
    throw new ApiError(
      `Resposta inválida do servidor (${label}).`,
      500,
    )
  }
  const item = raw as ProductionCollaboratorSummary
  const fullName =
    typeof item.fullName === 'string'
      ? item.fullName
      : typeof item.name === 'string'
        ? item.name
        : null
  if (!fullName) {
    throw new ApiError(`Resposta inválida (${label}: name).`, 500)
  }
  const avatarUrl = item.avatarUrl
  const initials = item.initials
  if (avatarUrl !== null && typeof avatarUrl !== 'string') {
    throw new ApiError(`Resposta inválida (${label}: avatar).`, 500)
  }
  if (typeof initials !== 'string') {
    throw new ApiError(`Resposta inválida (${label}: initials).`, 500)
  }
  if (!CREDENTIAL_STATUSES.has(item.productionCredentialStatus)) {
    throw new ApiError(
      `Resposta inválida (${label}: productionCredentialStatus).`,
      500,
    )
  }
  return {
    id: item.id,
    fullName,
    name: typeof item.name === 'string' ? item.name : fullName,
    displayName:
      typeof item.displayName === 'string' ? item.displayName : fullName,
    avatarUrl: avatarUrl ?? null,
    initials,
    teamName: item.teamName ?? null,
    productionCredentialStatus: item.productionCredentialStatus,
    ...(item.mustChangePin === true ? { mustChangePin: true } : {}),
  }
}

function assertProductionSession(data: unknown, label: string): ProductionSession {
  if (!data || typeof data !== 'object') {
    throw new ApiError(`Resposta inválida (${label}).`, 500)
  }
  const collaborator = assertCollaboratorSummary(
    (data as ProductionSession).collaborator,
    `${label}.collaborator`,
  )
  const scope = (data as ProductionSession).scope
  if (scope !== 'PRODUCTION_MODE') {
    throw new ApiError(`Resposta inválida (${label}: scope).`, 500)
  }
  const status = (data as ProductionSession).status
  const mustChangePin = (data as ProductionSession).mustChangePin
  return {
    collaborator,
    scope,
    ...(status === 'AUTHENTICATED' || status === 'PIN_CHANGE_REQUIRED'
      ? { status }
      : {}),
    ...(mustChangePin === true ? { mustChangePin: true } : {}),
  }
}

export async function listProductionCollaborators(): Promise<ProductionCollaboratorsList> {
  try {
    const data = await productionRequestJson<ProductionCollaboratorsList>(
      'GET',
      `${BASE}/collaborators`,
      { headers: kioskHeaders() },
    )
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      throw new ApiError(PRODUCTION_LIST_ERROR_MESSAGE, 500)
    }
    return {
      items: data.items.map((item, i) =>
        assertCollaboratorSummary(item, `collaborators[${i}]`),
      ),
    }
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 403 && e.code === KIOSK_REQUIRED_CODE) {
        throw new ApiError(PRODUCTION_LIST_KIOSK_MESSAGE, 403, {
          code: KIOSK_REQUIRED_CODE,
          cause: e,
        })
      }
      throw new ApiError(PRODUCTION_LIST_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_LIST_ERROR_MESSAGE, 503, { cause: e })
  }
}

export function mapProductionLoginError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    if (err.status === 401 && PIN_INVALID_CODES.has(err.code ?? '')) {
      return new ApiError(PRODUCTION_PIN_INVALID_MESSAGE, err.status, {
        code: err.code,
        cause: err,
      })
    }
    if (
      LOGIN_RETRY_CODES.has(err.code ?? '') ||
      err.status >= 500 ||
      err.status === 403
    ) {
      return new ApiError(PRODUCTION_LOGIN_ERROR_MESSAGE, err.status, {
        code: err.code,
        cause: err,
      })
    }
    if (err.status === 401) {
      return new ApiError(PRODUCTION_PIN_INVALID_MESSAGE, err.status, {
        code: err.code,
        cause: err,
      })
    }
    return new ApiError(PRODUCTION_LOGIN_ERROR_MESSAGE, err.status, {
      code: err.code,
      cause: err,
    })
  }
  return new ApiError(PRODUCTION_LOGIN_ERROR_MESSAGE, 503, { cause: err })
}

export async function loginProduction(
  collaboratorId: string,
  pin: string,
): Promise<ProductionSession> {
  try {
    const data = await productionRequestJson<ProductionSession>(
      'POST',
      `${BASE}/auth/login`,
      { body: { collaboratorId, pin } },
    )
    const session = assertProductionSession(data, 'login')
    if (session.status === 'PIN_CHANGE_REQUIRED' || session.mustChangePin) {
      return { ...session, mustChangePin: true, status: 'PIN_CHANGE_REQUIRED' }
    }
    return { ...session, mustChangePin: false, status: 'AUTHENTICATED' }
  } catch (e) {
    throw mapProductionLoginError(e)
  }
}

export async function changeProductionPin(
  newPin: string,
  confirmPin: string,
): Promise<void> {
  try {
    await productionRequestJson<void>('POST', `${BASE}/auth/change-pin`, {
      body: { newPin, confirmPin },
    })
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.code === 'PRODUCTION_DEFAULT_PIN_NOT_ALLOWED') {
        throw new ApiError(PRODUCTION_DEFAULT_PIN_MESSAGE, e.status, {
          code: e.code,
          cause: e,
        })
      }
      if (e.status === 401) {
        throw new ApiError('Sua sessão expirou. Entre novamente.', e.status, {
          code: e.code,
          cause: e,
        })
      }
      throw new ApiError(PRODUCTION_CHANGE_PIN_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_CHANGE_PIN_ERROR_MESSAGE, 503, { cause: e })
  }
}

export async function getProductionSession(): Promise<ProductionSession> {
  const data = await productionRequestJson<ProductionSession>(
    'GET',
    `${BASE}/auth/session`,
  )
  const session = assertProductionSession(data, 'session')
  return {
    ...session,
    mustChangePin: session.mustChangePin === true,
  }
}

export async function logoutProduction(): Promise<void> {
  await productionRequestJson<void>('POST', `${BASE}/auth/logout`, {})
}

export const PRODUCTION_TIME_ENTRY_ERROR_MESSAGE =
  'Não foi possível registrar o apontamento.'

export const PRODUCTION_TIME_ENTRY_UNASSIGNED_MESSAGE =
  'Essa atividade não permite apontamento agora.'

export const PRODUCTION_WORK_QUEUE_ERROR_MESSAGE =
  'Não foi possível carregar suas atividades.'

const TIME_ENTRY_UNASSIGNED_CODE = 'TIME_ENTRY_UNASSIGNED_REQUIRES_JUSTIFICATION'

export async function createProductionTimeEntry(
  input: ProductionTimeEntryPayload,
): Promise<ProductionTimeEntryResult> {
  try {
    const data = await productionRequestJson<ProductionTimeEntryResult>(
      'POST',
      `${BASE}/time-entries`,
      { body: input },
    )
    return data
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.code === TIME_ENTRY_UNASSIGNED_CODE) {
        throw new ApiError(PRODUCTION_TIME_ENTRY_UNASSIGNED_MESSAGE, e.status, {
          code: e.code,
          cause: e,
        })
      }
      if (e.status === 401) {
        throw new ApiError('Sua sessão expirou. Entre novamente.', e.status, {
          code: e.code,
          cause: e,
        })
      }
      throw new ApiError(PRODUCTION_TIME_ENTRY_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_TIME_ENTRY_ERROR_MESSAGE, 503, { cause: e })
  }
}

export async function getProductionWorkQueue(
  date?: string,
): Promise<ProductionWorkQueueResponse> {
  try {
    const path = date
      ? `${BASE}/me/work-queue?date=${encodeURIComponent(date)}`
      : `${BASE}/me/work-queue`
    const data = await productionRequestJson<ProductionWorkQueueResponse>('GET', path)
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      throw new ApiError(PRODUCTION_WORK_QUEUE_ERROR_MESSAGE, 500)
    }
    return data
  } catch (e) {
    if (e instanceof ApiError) {
      throw new ApiError(PRODUCTION_WORK_QUEUE_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_WORK_QUEUE_ERROR_MESSAGE, 503, { cause: e })
  }
}

export const PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE =
  'Não foi possível registrar o apontamento extra esteira.'

/** GET /api/v1/production/extra-time-entries/descriptions — catálogo "Extra esteira" (Kiosk). */
export async function listProductionExtraTimeEntryDescriptions(): Promise<
  ProductionExtraTimeEntryDescriptionOption[]
> {
  try {
    const data = await productionRequestJson<ProductionExtraTimeEntryDescriptionOption[]>(
      'GET',
      `${BASE}/extra-time-entries/descriptions`,
    )
    return Array.isArray(data) ? data : []
  } catch (e) {
    if (e instanceof ApiError) {
      throw new ApiError(PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE, 503, { cause: e })
  }
}

/** GET /api/v1/production/extra-time-entries — histórico recente (Kiosk). */
export async function listProductionExtraTimeEntries(
  limit?: number,
): Promise<ProductionExtraTimeEntry[]> {
  try {
    const path =
      limit != null
        ? `${BASE}/extra-time-entries?limit=${encodeURIComponent(String(limit))}`
        : `${BASE}/extra-time-entries`
    const data = await productionRequestJson<ProductionExtraTimeEntry[]>('GET', path)
    return Array.isArray(data) ? data : []
  } catch (e) {
    if (e instanceof ApiError) {
      throw new ApiError(PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE, 503, { cause: e })
  }
}

/** POST /api/v1/production/extra-time-entries — apontamento avulso "Extra esteira" (Kiosk). */
export async function createProductionExtraTimeEntry(
  payload: ProductionExtraTimeEntryPayload,
): Promise<ProductionExtraTimeEntry> {
  try {
    return await productionRequestJson<ProductionExtraTimeEntry>(
      'POST',
      `${BASE}/extra-time-entries`,
      { body: payload },
    )
  } catch (e) {
    if (e instanceof ApiError) {
      throw new ApiError(PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_EXTRA_TIME_ENTRY_ERROR_MESSAGE, 503, { cause: e })
  }
}

export const PRODUCTION_TIME_ENTRY_CANDIDATES_ERROR_MESSAGE =
  'Não foi possível buscar atividades.'

export type ProductionTimeEntryCandidatesResult = {
  items: TimeEntryCandidateItem[]
  collaboratorId: string | null
  unavailableReason: string | null
  /** Cursor da próxima página ("Carregar mais"); `null` = fim da lista. */
  nextCursor: string | null
}

/**
 * GET /api/v1/production/me/time-entry-candidates — atividades apontáveis para "Outra
 * atividade" (Kiosk); mesmo formato de `listTimeEntryCandidates` (fluxo web).
 */
export async function listProductionTimeEntryCandidates(options?: {
  q?: string
  limit?: number
  includeUnassigned?: boolean
  cursor?: string | null
}): Promise<ProductionTimeEntryCandidatesResult> {
  try {
    const sp = new URLSearchParams()
    if (options?.q?.trim()) sp.set('q', options.q.trim())
    if (options?.limit != null) sp.set('limit', String(options.limit))
    if (options?.includeUnassigned) sp.set('includeUnassigned', 'true')
    if (options?.cursor) sp.set('cursor', options.cursor)
    const qs = sp.toString()
    const path = qs
      ? `${BASE}/me/time-entry-candidates?${qs}`
      : `${BASE}/me/time-entry-candidates`
    const { data, meta } = await productionRequestJsonEnvelope<TimeEntryCandidateItem[]>(
      'GET',
      path,
    )
    return {
      items: Array.isArray(data) ? data : [],
      collaboratorId: (meta.collaboratorId as string | null | undefined) ?? null,
      unavailableReason: (meta.unavailableReason as string | null | undefined) ?? null,
      nextCursor: (meta.nextCursor as string | null | undefined) ?? null,
    }
  } catch (e) {
    if (e instanceof ApiError) {
      throw new ApiError(PRODUCTION_TIME_ENTRY_CANDIDATES_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_TIME_ENTRY_CANDIDATES_ERROR_MESSAGE, 503, { cause: e })
  }
}

/**
 * POST /api/v1/production/time-entries/unassigned-exception — "Outra atividade" (Kiosk):
 * apontamento excepcional em atividade real de esteira, sem tornar o colaborador responsável.
 */
export async function createProductionUnassignedTimeEntry(
  payload: ProductionUnassignedTimeEntryPayload,
): Promise<ProductionTimeEntryResult> {
  try {
    return await productionRequestJson<ProductionTimeEntryResult>(
      'POST',
      `${BASE}/time-entries/unassigned-exception`,
      { body: payload },
    )
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.code === TIME_ENTRY_UNASSIGNED_CODE) {
        throw new ApiError(PRODUCTION_TIME_ENTRY_UNASSIGNED_MESSAGE, e.status, {
          code: e.code,
          cause: e,
        })
      }
      if (e.status === 401) {
        throw new ApiError('Sua sessão expirou. Entre novamente.', e.status, {
          code: e.code,
          cause: e,
        })
      }
      throw new ApiError(PRODUCTION_TIME_ENTRY_ERROR_MESSAGE, e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(PRODUCTION_TIME_ENTRY_ERROR_MESSAGE, 503, { cause: e })
  }
}

export const PRODUCTION_KIOSK_V2_CONVEYORS_ERROR_MESSAGE =
  'Não foi possível carregar os carros.'
export const PRODUCTION_KIOSK_V2_CONVEYOR_ERROR_MESSAGE =
  'Não foi possível carregar as tarefas deste carro.'

function rethrowKioskV2Error(e: unknown, message: string): never {
  if (e instanceof ApiError) {
    if (e.status === 401) {
      throw new ApiError('Sua sessão expirou. Entre novamente.', e.status, {
        code: e.code,
        cause: e,
      })
    }
    throw new ApiError(message, e.status, { code: e.code, cause: e })
  }
  throw new ApiError(message, 503, { cause: e })
}

/** GET /api/v1/production/me/kiosk-v2/conveyors — Kiosk 2.0: carros com atividade do colaborador. */
export async function listProductionKioskV2Conveyors(): Promise<KioskV2ConveyorSummary[]> {
  try {
    const data = await productionRequestJson<KioskV2ConveyorSummary[]>(
      'GET',
      `${BASE}/me/kiosk-v2/conveyors`,
    )
    return Array.isArray(data) ? data : []
  } catch (e) {
    rethrowKioskV2Error(e, PRODUCTION_KIOSK_V2_CONVEYORS_ERROR_MESSAGE)
  }
}

/** GET /api/v1/production/me/kiosk-v2/conveyors/:conveyorId — Kiosk 2.0: tarefas do carro. */
export async function getProductionKioskV2Conveyor(
  conveyorId: string,
): Promise<KioskV2ConveyorDetail> {
  try {
    const data = await productionRequestJson<KioskV2ConveyorDetail>(
      'GET',
      `${BASE}/me/kiosk-v2/conveyors/${encodeURIComponent(conveyorId)}`,
    )
    if (!data || typeof data !== 'object' || !Array.isArray(data.blocks)) {
      throw new ApiError(PRODUCTION_KIOSK_V2_CONVEYOR_ERROR_MESSAGE, 500)
    }
    return data
  } catch (e) {
    rethrowKioskV2Error(e, PRODUCTION_KIOSK_V2_CONVEYOR_ERROR_MESSAGE)
  }
}
