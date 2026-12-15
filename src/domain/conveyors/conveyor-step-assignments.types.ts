/**
 * Contratos de leitura — alinhados a `conveyorAssignments.dto.ts` no servidor.
 */

export type ConveyorStepAssigneeListItem = {
  id: string
  type: 'COLLABORATOR' | 'TEAM'
  collaboratorId: string | null
  collaboratorName: string | null
  teamId: string | null
  teamName: string | null
  isPrimary: boolean
  assignmentOrigin: 'manual' | 'base' | 'reaproveitada'
  orderIndex: number
  createdAt: string
  updatedAt: string
}

export type TimeEntryDelegationClient = {
  isDelegated: boolean
  recordedByAppUserId: string | null
  recordedByUserEmail: string | null
  delegationReason: string | null
}

export type ConveyorStepTimeEntryListItem = TimeEntryDelegationClient & {
  id: string
  collaboratorId: string
  collaboratorName: string | null
  conveyorNodeAssigneeId: string | null
  minutes: number
  executedQuantity?: number | null
  notes: string | null
  entryMode: 'manual' | 'guided' | 'imported'
  /** Ausente em respostas antigas — tratar como ASSIGNED. */
  entryOrigin?: 'ASSIGNED' | 'UNASSIGNED_EXCEPTION'
  exceptionJustification?: string | null
  /** S3 — ausente em respostas antigas. */
  isOutOfSequence?: boolean
  outOfSequenceJustification?: string | null
  /** Justificativa padronizada (catálogo) — ausente em respostas antigas. */
  standardJustificationLabel?: string | null
  standardJustificationComplement?: string | null
  entryAt: string
  createdAt: string
  updatedAt: string
}

/** POST /api/v1/conveyors/.../time-entries — resposta (envelope `data`). */
export type ConveyorStepTimeEntryCreated = TimeEntryDelegationClient & {
  id: string
  conveyorId: string
  stepNodeId: string
  collaboratorId: string
  conveyorNodeAssigneeId: string | null
  minutes: number
  executedQuantity?: number | null
  notes: string | null
  entryMode: 'manual' | 'guided' | 'imported'
  entryOrigin?: 'ASSIGNED' | 'UNASSIGNED_EXCEPTION'
  exceptionJustification?: string | null
  isOutOfSequence?: boolean
  outOfSequenceJustification?: string | null
  entryAt: string
  createdAt: string
}

export type PostConveyorStepTimeEntryBody = {
  minutes: number
  /** Evolução acumulada declarada da atividade, não consumo de horas. */
  sessionCompletionPct?: number | null
  executedQuantity?: number | null
  notes?: string | null
  /** Alias aceite pelo backend (mapeia para `notes`). */
  description?: string | null
  /** Obrigatório quando o colaborador não está alocado na atividade. */
  exceptionJustification?: string | null
  exceptionJustificationId?: string
  exceptionJustificationComplement?: string
  /** Obrigatório quando a atividade está fora da sequência recomendada (S3). */
  outOfSequenceJustification?: string | null
  outOfSequenceJustificationId?: string
  outOfSequenceJustificationComplement?: string
  justificationId?: string
  justificationComplement?: string
  entryAt?: string
  entryMode?: 'manual' | 'guided' | 'imported'
  /** Quando true, conclui operacionalmente o STEP na mesma transação. */
  markAsDone?: boolean
}

/** POST .../time-entries/on-behalf */
export type PostConveyorStepTimeEntryOnBehalfBody = {
  targetCollaboratorId: string
  minutes: number
  executedQuantity?: number | null
  notes?: string | null
  entryAt?: string
  reason: string
  outOfSequenceJustification?: string
  outOfSequenceJustificationId?: string
  outOfSequenceJustificationComplement?: string
  justificationId?: string
  justificationComplement?: string
}

/** PATCH .../time-entries/:timeEntryId — correção gerencial (XOR minutes|executedQuantity). */
export type PatchConveyorStepTimeEntryBody = {
  expectedUpdatedAt: string
  reason: string
  minutes?: number
  executedQuantity?: number | null
}
