import { z } from 'zod'
import { isValidDateOnly } from '../../shared/operationalWorkDate.js'

const civilDate = z.string().refine(isValidDateOnly, 'Data inválida.')

export const managerTimeEntriesQuerySchema = z.object({
  collaboratorId: z.string().uuid(),
  from: civilDate,
  to: civilDate,
  os: z.string().trim().max(200).default(''),
  offset: z.coerce.number().int().min(0).max(2147483547).default(0),
}).superRefine((value, ctx) => {
  if (value.from > value.to) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['to'], message: 'Data final anterior à inicial.' })
  }
})

export const managerExtraTimeEntryPatchSchema = z.object({
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  minutes: z.number().int().min(1).max(2147483647),
  reason: z.string().trim().min(1, 'Informe o motivo da correção.').max(4000),
}).strict()

export const managerTimeEntryDeleteSchema = z.object({
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(1, 'Informe a justificativa da remoção.').max(4000),
}).strict()

export const managerConveyorTimeEntryDeleteSchema = managerTimeEntryDeleteSchema.extend({
  activityAction: z.enum(['KEEP_COMPLETED', 'REOPEN']).optional(),
  expectedCompletedAt: z.string().datetime({ offset: true }).nullable().optional(),
}).superRefine((value, ctx) => {
  if (value.activityAction && value.expectedCompletedAt === undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['expectedCompletedAt'], message: 'Atualize a situação da atividade antes de confirmar.' })
  }
})
