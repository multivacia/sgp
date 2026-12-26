import type { ProductionWorkQueuePreviousOpenActivity } from './production.types'

/** GET /api/v1/production/me/kiosk-v2/conveyors — carro com atividade do colaborador. */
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
  /** Fim previsto (YYYY-MM-DD) ou null. */
  plannedEndDate: string | null
  /** Em atraso pela regra do Painel Operacional. */
  isLate: boolean
}

export type KioskV2Activity = {
  stepNodeId: string
  activityTitle: string
  sectorTitle: string
  plannedMinutes: number | null
  isDone: boolean
  /** Dispensada: fora do total e das concluídas. */
  isDismissed: boolean
  isMine: boolean
  myRealizedMinutes: number
  /** Total apontado no STEP por todos (base da regra de excesso no backend). */
  stepRealizedMinutes: number
  /** Não concluída e com algum apontamento. */
  isInProgress: boolean
  /** Quem faz a atividade (colaborador ou time), ou null. */
  responsibleLabel: string | null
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

/** Tarefa do carro. */
export type KioskV2Block = {
  taskNodeId: string
  /** Posição real da Tarefa na esteira (1..N). */
  position: number
  title: string
  rawTitle: string
  /** Sem as dispensadas. */
  totalActivities: number
  doneActivities: number
  dismissedActivities: number
  inProgressActivities: number
  myOpenActivities: number
  activities: KioskV2Activity[]
}

/** GET /api/v1/production/me/kiosk-v2/conveyors/:conveyorId */
export type KioskV2ConveyorDetail = {
  conveyorId: string
  conveyorCode: string | null
  conveyorName: string
  vehicleLabel: string | null
  plannedEndDate: string | null
  isLate: boolean
  /** Sem as dispensadas. */
  totalActivities: number
  doneActivities: number
  dismissedActivities: number
  inProgressActivities: number
  blocks: KioskV2Block[]
}
