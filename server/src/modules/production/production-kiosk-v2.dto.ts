import type { TimeEntryCandidatePreviousOpenApi } from '../my-activities/my-activities.dto.js'

/** Item de GET /production/me/kiosk-v2/conveyors — um carro com serviço do colaborador. */
export type KioskV2ConveyorSummaryApi = {
  conveyorId: string
  conveyorCode: string | null
  /** Nome da esteira (na Bravo, normalmente o número da OS). */
  conveyorName: string
  /** Veículo (decisão de 18/12/2026: exibido no Kiosk 2.0). Cliente e placa não são expostos. */
  vehicleLabel: string | null
  /** Atividades abertas e apontáveis do colaborador nesta esteira. */
  myOpenActivities: number
  /** Último apontamento do colaborador nesta esteira (ISO), ou null. */
  myLastEntryAt: string | null
}

/** Atividade (STEP) de uma parte do carro. */
export type KioskV2ActivityApi = {
  stepNodeId: string
  activityTitle: string
  sectorTitle: string
  /** Minutos previstos do STEP (exibição). */
  plannedMinutes: number | null
  /** STEP concluído ou dispensado. */
  isDone: boolean
  /** Atividade apontável do colaborador (mesmo conjunto de time-entry-candidates). */
  isMine: boolean
  /** Minutos apontados pelo colaborador neste STEP. */
  myRealizedMinutes: number
  /** Minutos apontados por todos neste STEP (base da regra de excesso no backend). */
  stepRealizedMinutes: number
  /** Previsto do plano publicado para o colaborador (base da regra de excesso), ou null. */
  excessCheckPlannedMinutes: number | null
  lastSessionCompletionPct: number | null
  canPointTime: boolean
  canCompleteStep: boolean
  blockingReason?: string
  isOutOfSequence: boolean
  hasPreviousPendingStep: boolean
  requiresOutOfSequenceJustification: boolean
  sequenceWarningLabel?: string
  allPreviousOpenActivities: TimeEntryCandidatePreviousOpenApi[]
}

/** Parte do carro (Tarefa / OPTION). */
export type KioskV2BlockApi = {
  taskNodeId: string
  /** Posição real da Tarefa na esteira (1..N). */
  position: number
  /** Nome da Tarefa sem o número digitado no início ("4 - TETO" → "TETO"). */
  title: string
  /** Nome original da Tarefa (base do casamento de ícone). */
  rawTitle: string
  totalActivities: number
  doneActivities: number
  myOpenActivities: number
  activities: KioskV2ActivityApi[]
}

/** GET /production/me/kiosk-v2/conveyors/:conveyorId */
export type KioskV2ConveyorDetailApi = {
  conveyorId: string
  conveyorCode: string | null
  conveyorName: string
  vehicleLabel: string | null
  blocks: KioskV2BlockApi[]
}
