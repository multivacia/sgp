import type { ProductionWorkQueuePreviousOpenActivity } from './production.types'

/** GET /api/v1/production/me/kiosk-v2/conveyors — carro com serviço do colaborador. */
export type KioskV2ConveyorSummary = {
  conveyorId: string
  conveyorCode: string | null
  /** Nome da esteira (na Bravo, normalmente o número da OS). */
  conveyorName: string
  /** Veículo. Cliente e placa não são expostos no Kiosk. */
  vehicleLabel: string | null
  myOpenActivities: number
  /** ISO 8601 ou null. */
  myLastEntryAt: string | null
}

export type KioskV2Activity = {
  stepNodeId: string
  activityTitle: string
  sectorTitle: string
  plannedMinutes: number | null
  isDone: boolean
  isMine: boolean
  myRealizedMinutes: number
  /** Total apontado no STEP por todos (base da regra de excesso no backend). */
  stepRealizedMinutes: number
  /** Previsto do plano publicado do colaborador (base da regra de excesso) ou null. */
  excessCheckPlannedMinutes: number | null
  lastSessionCompletionPct: number | null
  canPointTime: boolean
  canCompleteStep: boolean
  blockingReason?: string
  isOutOfSequence: boolean
  hasPreviousPendingStep: boolean
  requiresOutOfSequenceJustification: boolean
  sequenceWarningLabel?: string
  allPreviousOpenActivities: ProductionWorkQueuePreviousOpenActivity[]
}

/** Parte do carro (Tarefa). */
export type KioskV2Block = {
  taskNodeId: string
  /** Posição real da Tarefa na esteira (1..N). */
  position: number
  title: string
  rawTitle: string
  totalActivities: number
  doneActivities: number
  myOpenActivities: number
  activities: KioskV2Activity[]
}

/** GET /api/v1/production/me/kiosk-v2/conveyors/:conveyorId */
export type KioskV2ConveyorDetail = {
  conveyorId: string
  conveyorCode: string | null
  conveyorName: string
  vehicleLabel: string | null
  blocks: KioskV2Block[]
}
