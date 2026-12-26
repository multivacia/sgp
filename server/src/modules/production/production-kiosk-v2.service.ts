import type pg from 'pg'
import { AppError } from '../../shared/errors/AppError.js'
import { ErrorCodes } from '../../shared/errors/errorCodes.js'
import { getOperationalBucketForConveyor } from '../../shared/operationalBucket.js'
import { sumRealizedMinutesByStepForConveyor } from '../conveyors/conveyorNodeWorkload.repository.js'
import type { TimeEntryCandidateItemApi } from '../my-activities/my-activities.dto.js'
import { serviceListTimeEntryCandidates } from '../my-activities/my-activities.service.js'
import type {
  KioskV2ActivityApi,
  KioskV2BlockApi,
  KioskV2ConveyorDetailApi,
  KioskV2ConveyorSummaryApi,
} from './production-kiosk-v2.dto.js'
import {
  findKioskV2ConveyorHeader,
  findLastTimeEntryAtByConveyorForCollaborator,
  findPlannedEndDateByConveyor,
  listStepResponsibleNames,
  listKioskV2ConveyorStructure,
  listPublishedPlanMinutesByStepForCollaborator,
  type KioskV2StructureNodeRow,
} from './production-kiosk-v2.repository.js'

/** Página interna ao varrer todos os candidatos (o limite HTTP de 50 não se aplica aqui). */
const KIOSK_V2_CANDIDATES_PAGE = 500
/** Proteção contra laço infinito: 500 × 40 = 20.000 atividades. */
const KIOSK_V2_CANDIDATES_MAX_PAGES = 40

const KIOSK_V2_CONVEYOR_STATUSES = new Set(['A_INICIAR', 'EM_ANDAMENTO'])

/**
 * Todas as atividades apontáveis do colaborador — mesmo conjunto de
 * `GET /production/me/time-entry-candidates` sem `includeUnassigned`.
 */
export async function collectKioskV2Candidates(
  pool: pg.Pool,
  collaboratorId: string,
): Promise<TimeEntryCandidateItemApi[]> {
  const all: TimeEntryCandidateItemApi[] = []
  let cursor: string | null = null
  for (let page = 0; page < KIOSK_V2_CANDIDATES_MAX_PAGES; page++) {
    const result = await serviceListTimeEntryCandidates(pool, {
      collaboratorId,
      q: null,
      limit: KIOSK_V2_CANDIDATES_PAGE,
      includeUnassigned: false,
      cursor,
    })
    all.push(...result.items)
    if (!result.nextCursor) break
    cursor = result.nextCursor
  }
  return all
}

/** Agrupa candidatos por esteira e ordena: último apontamento desc, depois mais atividades. */
/** Atraso pela regra do Painel Operacional (`operationalBucket`): fim previsto < hoje e não finalizada. */
export function isKioskV2ConveyorLate(
  operationalStatus: string,
  plannedEndDate: string | null,
  now: Date = new Date(),
): boolean {
  return getOperationalBucketForConveyor(operationalStatus, null, now, plannedEndDate) === 'em_atraso'
}

export function buildKioskV2ConveyorList(
  candidates: TimeEntryCandidateItemApi[],
  lastEntryAtByConveyor: Map<string, string>,
  deadlines: Map<string, { operationalStatus: string; plannedEndDate: string | null }> = new Map(),
  now: Date = new Date(),
): KioskV2ConveyorSummaryApi[] {
  const byConveyor = new Map<string, KioskV2ConveyorSummaryApi>()
  for (const c of candidates) {
    if (!c.isAssignedToMe) continue
    const cur = byConveyor.get(c.conveyorId)
    if (cur) {
      cur.myOpenActivities += 1
      continue
    }
    byConveyor.set(c.conveyorId, {
      conveyorId: c.conveyorId,
      conveyorCode: c.conveyorCode,
      conveyorName: c.conveyorName,
      vehicleLabel: c.vehicleLabel?.trim() ? c.vehicleLabel.trim() : null,
      myOpenActivities: 1,
      myLastEntryAt: lastEntryAtByConveyor.get(c.conveyorId) ?? null,
      plannedEndDate: deadlines.get(c.conveyorId)?.plannedEndDate ?? null,
      isLate: (() => {
        const d = deadlines.get(c.conveyorId)
        return d ? isKioskV2ConveyorLate(d.operationalStatus, d.plannedEndDate, now) : false
      })(),
    })
  }
  return [...byConveyor.values()].sort((a, b) => {
    const at = a.myLastEntryAt ? Date.parse(a.myLastEntryAt) : Number.NEGATIVE_INFINITY
    const bt = b.myLastEntryAt ? Date.parse(b.myLastEntryAt) : Number.NEGATIVE_INFINITY
    if (at !== bt) return bt - at
    if (a.myOpenActivities !== b.myOpenActivities) return b.myOpenActivities - a.myOpenActivities
    return a.conveyorName.localeCompare(b.conveyorName, 'pt-BR')
  })
}

/** Remove o número digitado no início do nome da Tarefa ("4 - TETO" → "TETO"). */
export function stripTaskNumberPrefix(name: string): string {
  const cleaned = name.replace(/^\s*\d+\s*[-–.)]\s*/, '').replace(/\s+/g, ' ').trim()
  return cleaned || name.trim()
}

/** "João", "João e Maria", "João + 2" ou, sem colaborador, "Time Montagem". */
export function formatKioskV2Responsible(
  r: { collaborators: string[]; teams: string[] } | undefined,
): string | null {
  if (!r) return null
  if (r.collaborators.length === 1) return r.collaborators[0]
  if (r.collaborators.length === 2) return `${r.collaborators[0]} e ${r.collaborators[1]}`
  if (r.collaborators.length > 2) return `${r.collaborators[0]} + ${r.collaborators.length - 1}`
  if (r.teams.length > 0) return r.teams.map((t) => `Time ${t}`).join(', ')
  return null
}

/** Monta as tarefas do carro (OPTION), com setores (AREA) e atividades (STEP) na ordem estrutural. */
export function buildKioskV2Blocks(input: {
  structure: KioskV2StructureNodeRow[]
  candidates: TimeEntryCandidateItemApi[]
  stepRealizedMinutes: Map<string, number>
  excessCheckPlannedMinutes: Map<string, number>
  responsibles?: Map<string, { collaborators: string[]; teams: string[] }>
}): KioskV2BlockApi[] {
  const candidateByStep = new Map<string, TimeEntryCandidateItemApi>()
  for (const c of input.candidates) {
    if (c.isAssignedToMe) candidateByStep.set(c.stepNodeId, c)
  }

  const children = new Map<string, KioskV2StructureNodeRow[]>()
  const options: KioskV2StructureNodeRow[] = []
  for (const n of input.structure) {
    if (n.node_type === 'OPTION') {
      options.push(n)
      continue
    }
    if (!n.parent_id) continue
    const list = children.get(n.parent_id) ?? []
    list.push(n)
    children.set(n.parent_id, list)
  }
  const byOrder = (a: KioskV2StructureNodeRow, b: KioskV2StructureNodeRow) =>
    a.order_index - b.order_index || a.id.localeCompare(b.id)
  options.sort(byOrder)

  const blocks: KioskV2BlockApi[] = []
  options.forEach((opt, index) => {
    const activities: KioskV2ActivityApi[] = []
    const areas = (children.get(opt.id) ?? []).filter((n) => n.node_type === 'AREA').sort(byOrder)
    for (const area of areas) {
      const steps = (children.get(area.id) ?? [])
        .filter((n) => n.node_type === 'STEP')
        .sort(byOrder)
      for (const step of steps) {
        const cand = candidateByStep.get(step.id)
        const isDone = step.operational_status === 'COMPLETED'
        const isDismissed = step.operational_status === 'ABORTED'
        const isClosed = isDone || isDismissed
        const stepRealized = input.stepRealizedMinutes.get(step.id) ?? 0
        activities.push({
          stepNodeId: step.id,
          activityTitle: step.name.trim(),
          sectorTitle: area.name.trim(),
          plannedMinutes: step.planned_minutes,
          isDone,
          isDismissed,
          isMine: Boolean(cand) && !isClosed,
          myRealizedMinutes: cand?.realizedMinutes ?? 0,
          stepRealizedMinutes: stepRealized,
          isInProgress: !isClosed && stepRealized > 0,
          responsibleLabel: formatKioskV2Responsible(input.responsibles?.get(step.id)),
          excessCheckPlannedMinutes: input.excessCheckPlannedMinutes.get(step.id) ?? null,
          lastSessionCompletionPct: cand?.lastSessionCompletionPct ?? null,
          canPointTime: cand ? cand.canPointTime : false,
          canCompleteStep: cand ? cand.canCompleteStep : false,
          ...(cand?.blockingReason ? { blockingReason: cand.blockingReason } : {}),
          isOutOfSequence: cand?.isOutOfSequence ?? false,
          hasPreviousPendingStep: cand?.hasPreviousPendingStep ?? false,
          requiresOutOfSequenceJustification: cand?.requiresOutOfSequenceJustification ?? false,
          ...(cand?.sequenceWarningLabel
            ? { sequenceWarningLabel: cand.sequenceWarningLabel }
            : {}),
          allPreviousOpenActivities: cand?.allPreviousOpenActivities ?? [],
        })
      }
    }
    if (activities.length === 0) return
    blocks.push({
      taskNodeId: opt.id,
      position: index + 1,
      title: stripTaskNumberPrefix(opt.name),
      rawTitle: opt.name.trim(),
      totalActivities: activities.filter((a) => !a.isDismissed).length,
      doneActivities: activities.filter((a) => a.isDone).length,
      dismissedActivities: activities.filter((a) => a.isDismissed).length,
      inProgressActivities: activities.filter((a) => a.isInProgress).length,
      myOpenActivities: activities.filter((a) => a.isMine).length,
      activities,
    })
  })
  return blocks
}

export async function serviceListKioskV2Conveyors(
  pool: pg.Pool,
  collaboratorId: string,
): Promise<KioskV2ConveyorSummaryApi[]> {
  const candidates = await collectKioskV2Candidates(pool, collaboratorId)
  const conveyorIds = [...new Set(candidates.map((c) => c.conveyorId))]
  const [lastEntry, deadlines] = await Promise.all([
    findLastTimeEntryAtByConveyorForCollaborator(pool, collaboratorId, conveyorIds),
    findPlannedEndDateByConveyor(pool, conveyorIds),
  ])
  return buildKioskV2ConveyorList(candidates, lastEntry, deadlines)
}

export async function serviceGetKioskV2Conveyor(
  pool: pg.Pool,
  input: { collaboratorId: string; conveyorId: string },
): Promise<KioskV2ConveyorDetailApi> {
  const header = await findKioskV2ConveyorHeader(pool, input.conveyorId)
  if (!header || !KIOSK_V2_CONVEYOR_STATUSES.has(header.operational_status)) {
    throw new AppError('Esteira não encontrada.', 404, ErrorCodes.NOT_FOUND)
  }
  const [structure, allCandidates, stepRealized, excessPlanned, responsibles] = await Promise.all([
    listKioskV2ConveyorStructure(pool, input.conveyorId),
    collectKioskV2Candidates(pool, input.collaboratorId),
    sumRealizedMinutesByStepForConveyor(pool, input.conveyorId),
    listPublishedPlanMinutesByStepForCollaborator(pool, input),
    listStepResponsibleNames(pool, input.conveyorId),
  ])
  const candidates = allCandidates.filter((c) => c.conveyorId === input.conveyorId)
  const blocks = buildKioskV2Blocks({
    structure,
    candidates,
    stepRealizedMinutes: stepRealized,
    excessCheckPlannedMinutes: excessPlanned,
    responsibles,
  })
  return {
    conveyorId: header.id,
    conveyorCode: header.code,
    conveyorName: header.name,
    vehicleLabel: header.vehicle?.trim() ? header.vehicle.trim() : null,
    plannedEndDate: header.planned_end_date,
    isLate: isKioskV2ConveyorLate(header.operational_status, header.planned_end_date),
    totalActivities: blocks.reduce((t, b) => t + b.totalActivities, 0),
    doneActivities: blocks.reduce((t, b) => t + b.doneActivities, 0),
    dismissedActivities: blocks.reduce((t, b) => t + b.dismissedActivities, 0),
    inProgressActivities: blocks.reduce((t, b) => t + b.inProgressActivities, 0),
    blocks,
  }
}
