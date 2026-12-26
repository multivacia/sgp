import type { TimeEntryCandidatePreviousOpenApi } from '../my-activities/my-activities.dto.js'

/** Item de GET /production/me/kiosk-v2/conveyors — um carro com atividade do colaborador. */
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
  /** Fim previsto (YYYY-MM-DD) ou null (sem fim previsto). */
  plannedEndDate: string | null
  /** Em atraso pela regra do Painel Operacional (fim previsto < hoje, não finalizada). */
  isLate: boolean
}

/** Atividade (STEP) de uma tarefa do carro. */
export type KioskV2ActivityApi = {
  stepNodeId: string
  activityTitle: string
  sectorTitle: string
  /** Minutos previstos do STEP (exibição). */
  plannedMinutes: number | null
  /** STEP concluído (dispensado não conta como concluído). */
  isDone: boolean
  /** STEP dispensado (ABORTED): fora do total e das concluídas. */
  isDismissed: boolean
  /** Atividade apontável do colaborador (mesmo conjunto de time-entry-candidates). */
  isMine: boolean
  /** Minutos apontados pelo colaborador neste STEP. */
  myRealizedMinutes: number
  /** Minutos apontados por todos neste STEP (base da regra de excesso no backend). */
  stepRealizedMinutes: number
  /** Não concluída e com algum apontamento de qualquer colaborador. */
  isInProgress: boolean
  /** Responsáveis: colaboradores (principal primeiro) e, sem eles, times. */
  responsibleLabel: string | null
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

/** Tarefa do carro (OPTION). */
export type KioskV2BlockApi = {
  taskNodeId: string
  /** Posição real da Tarefa na esteira (1..N). */
  position: number
  /** Nome da Tarefa sem o número digitado no início ("4 - TETO" → "TETO"). */
  title: string
  /** Nome original da Tarefa (base do casamento de ícone). */
  rawTitle: string
  /** Sem as dispensadas. */
  totalActivities: number
  doneActivities: number
  dismissedActivities: number
  inProgressActivities: number
  myOpenActivities: number
  activities: KioskV2ActivityApi[]
}

/** GET /production/me/kiosk-v2/conveyors/:conveyorId */
export type KioskV2ConveyorDetailApi = {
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
  blocks: KioskV2BlockApi[]
}
