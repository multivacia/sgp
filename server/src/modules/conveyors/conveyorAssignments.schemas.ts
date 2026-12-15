import { z } from 'zod'

export const conveyorStepParamsSchema = z.object({
  conveyorId: z.string().uuid(),
  stepNodeId: z.string().uuid(),
})

export const assigneeScopedParamsSchema = conveyorStepParamsSchema.extend({
  assigneeId: z.string().uuid(),
})

export const timeEntryScopedParamsSchema = conveyorStepParamsSchema.extend({
  timeEntryId: z.string().uuid(),
})

export const postAssigneeBodySchema = z.object({
  /** Retrocompat: ausente => COLLABORATOR. */
  type: z.enum(['COLLABORATOR', 'TEAM']).optional(),
  collaboratorId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  isPrimary: z.boolean().optional(),
  assignmentOrigin: z.enum(['manual', 'base', 'reaproveitada']).optional(),
  orderIndex: z.number().int().min(0).optional(),
}).superRefine((a, ctx) => {
  const t = a.type ?? 'COLLABORATOR'
  if (t === 'COLLABORATOR') {
    if (!a.collaboratorId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'collaboratorId é obrigatório para assignee COLLABORATOR.',
        path: ['collaboratorId'],
      })
    }
    if (a.teamId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'teamId não é permitido para assignee COLLABORATOR.',
        path: ['teamId'],
      })
    }
    return
  }
  if (!a.teamId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'teamId é obrigatório para assignee TEAM.',
      path: ['teamId'],
    })
  }
  if (a.collaboratorId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'collaboratorId não é permitido para assignee TEAM.',
      path: ['collaboratorId'],
    })
  }
  if (a.isPrimary === true) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Assignee TEAM não pode ser principal.',
      path: ['isPrimary'],
    })
  }
})

export type PostAssigneeBody = z.infer<typeof postAssigneeBodySchema>

const isoDateTime = z
  .string()
  .min(1)
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Data/hora inválida.')

/** POST time-entries: colaborador vem da sessão (`app_users.collaborator_id`). */
export const postTimeEntryBodySchema = z
  .object({
    minutes: z.number().int().positive(),
    executedQuantity: z.number().int().min(0).nullable().optional(),
    sessionCompletionPct: z.number().int().min(0).max(100).nullable().optional(),
    entryAt: isoDateTime.optional(),
    notes: z.union([z.string(), z.null()]).optional(),
    /** Alias opcional de `notes` (compatível com clientes que enviam `description`). */
    description: z.union([z.string(), z.null()]).optional(),
    entryMode: z.enum(['manual', 'guided', 'imported']).optional(),
    /** Obrigatória quando o colaborador não está alocado na atividade (origem derivada no servidor). */
    exceptionJustification: z.union([z.string().max(4000), z.null()]).optional(),
    exceptionJustificationId: z.string().uuid().optional(),
    exceptionJustificationComplement: z.union([z.string().max(2000), z.null()]).optional(),
    /** Obrigatória quando existem atividades anteriores ainda não concluídas nesta esteira. */
    outOfSequenceJustification: z.union([z.string().max(4000), z.null()]).optional(),
    outOfSequenceJustificationId: z.string().uuid().optional(),
    outOfSequenceJustificationComplement: z.union([z.string().max(2000), z.null()]).optional(),
    justificationId: z.string().uuid().optional(),
    justificationComplement: z.union([z.string().max(2000), z.null()]).optional(),
    /** Quando true, conclui operacionalmente o STEP na mesma transação do apontamento. */
    markAsDone: z.boolean().optional(),
  })
  .transform((b) => {
    const ejRaw =
      b.exceptionJustification === null || b.exceptionJustification === undefined
        ? undefined
        : b.exceptionJustification.trim()
    const oosRaw =
      b.outOfSequenceJustification === null || b.outOfSequenceJustification === undefined
        ? undefined
        : b.outOfSequenceJustification.trim()
    const executedQuantity =
      b.executedQuantity === null || b.executedQuantity === undefined
        ? undefined
        : b.executedQuantity
    return {
      minutes: b.minutes,
      executedQuantity,
      sessionCompletionPct: b.sessionCompletionPct ?? undefined,
      entryAt: b.entryAt,
      notes:
        b.notes !== undefined && b.notes !== null
          ? b.notes
          : b.description !== undefined
            ? b.description
            : undefined,
      entryMode: b.entryMode,
      exceptionJustification: ejRaw && ejRaw.length > 0 ? ejRaw : undefined,
      exceptionJustificationId: b.exceptionJustificationId,
      exceptionJustificationComplement:
        b.exceptionJustificationComplement === null ||
        b.exceptionJustificationComplement === undefined
          ? undefined
          : b.exceptionJustificationComplement.trim() || undefined,
      outOfSequenceJustification: oosRaw && oosRaw.length > 0 ? oosRaw : undefined,
      outOfSequenceJustificationId: b.outOfSequenceJustificationId,
      outOfSequenceJustificationComplement:
        b.outOfSequenceJustificationComplement === null ||
        b.outOfSequenceJustificationComplement === undefined
          ? undefined
          : b.outOfSequenceJustificationComplement.trim() || undefined,
      voluntaryJustificationId: b.justificationId,
      voluntaryJustificationComplement:
        b.justificationComplement === null || b.justificationComplement === undefined
          ? undefined
          : b.justificationComplement.trim() || undefined,
      markAsDone: b.markAsDone === true,
    }
  })

export type PostTimeEntryBody = z.infer<typeof postTimeEntryBodySchema>

export const postTimeEntryOnBehalfBodySchema = z.object({
  targetCollaboratorId: z.string().uuid(),
  minutes: z.number().int().positive(),
  executedQuantity: z.number().int().min(0).nullable().optional(),
  entryAt: isoDateTime.optional(),
  notes: z.union([z.string(), z.null()]).optional(),
  reason: z
    .string()
    .min(1, 'Indique o motivo.')
    .max(4000),
  outOfSequenceJustification: z.union([z.string().max(4000), z.null()]).optional(),
  outOfSequenceJustificationId: z.string().uuid().optional(),
  outOfSequenceJustificationComplement: z.union([z.string().max(2000), z.null()]).optional(),
  justificationId: z.string().uuid().optional(),
  justificationComplement: z.union([z.string().max(2000), z.null()]).optional(),
})

export type PostTimeEntryOnBehalfBody = z.infer<typeof postTimeEntryOnBehalfBodySchema>

export const patchTimeEntryBodySchema = z
  .object({
    expectedUpdatedAt: isoDateTime,
    reason: z
      .string()
      .min(1, 'Informe o motivo da correção.')
      .max(4000),
    minutes: z.number().int().positive().optional(),
    executedQuantity: z.number().int().min(0).nullable().optional(),
  })
  .superRefine((b, ctx) => {
    const hasMinutes = b.minutes !== undefined
    const hasQty = b.executedQuantity !== undefined
    if (hasMinutes === hasQty) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Altere apenas o tempo ou apenas a quantidade executada em cada correção.',
        path: hasMinutes ? ['minutes'] : ['executedQuantity'],
      })
    }
  })

export type PatchTimeEntryBody = z.infer<typeof patchTimeEntryBodySchema>

export const deleteTimeEntryBodySchema = z.object({
  reason: z
    .string()
    .min(1, 'Informe o motivo da remoção.')
    .max(4000)
    .optional(),
})

export type DeleteTimeEntryBody = z.infer<typeof deleteTimeEntryBodySchema>

export const patchConveyorStepCompletionBodySchema = z.object({
  action: z.enum(['COMPLETE', 'REOPEN']),
  note: z.string().max(2000).optional(),
  outOfSequenceJustification: z.union([z.string().max(4000), z.null()]).optional(),
  justificationId: z.string().uuid().optional(),
  justificationComplement: z.string().max(4000).optional(),
})

export type PatchConveyorStepCompletionBody = z.infer<
  typeof patchConveyorStepCompletionBodySchema
>

export const postConveyorStepAbortBodySchema = z.object({
  reasonCode: z.string().min(1).max(64),
  reasonText: z.union([z.string().max(2000), z.null()]).optional(),
})

export type PostConveyorStepAbortBody = z.infer<typeof postConveyorStepAbortBodySchema>

export const postConveyorStepRestoreAbortedBodySchema = z
  .object({})
  .passthrough()
  .optional()
  .default({})

export type PostConveyorStepRestoreAbortedBody = z.infer<
  typeof postConveyorStepRestoreAbortedBodySchema
>
