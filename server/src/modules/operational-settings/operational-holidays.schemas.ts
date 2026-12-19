import { z } from 'zod'

export const OPERATIONAL_HOLIDAY_KINDS = ['NACIONAL', 'ESTADUAL', 'MUNICIPAL', 'FACULTATIVO'] as const

export const operationalHolidayIdParamSchema = z.string().uuid({ message: 'Identificador inválido.' })

const holidayDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data deve estar no formato AAAA-MM-DD.' })
  .refine(
    (s) => {
      const [y, m, d] = s.split('-').map(Number)
      const dt = new Date(Date.UTC(y, m - 1, d))
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
    },
    { message: 'Data inválida.' },
  )

const descriptionSchema = z
  .string()
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, { message: 'Descrição é obrigatória.' })
      .max(120, { message: 'Descrição deve ter no máximo 120 caracteres.' }),
  )

const kindSchema = z.enum(OPERATIONAL_HOLIDAY_KINDS, {
  errorMap: () => ({ message: 'Tipo inválido.' }),
})

export const createOperationalHolidayBodySchema = z.object({
  holidayDate: holidayDateSchema,
  description: descriptionSchema,
  kind: kindSchema,
  isActive: z.boolean().optional(),
})

export const updateOperationalHolidayBodySchema = z.object({
  holidayDate: holidayDateSchema.optional(),
  description: descriptionSchema.optional(),
  kind: kindSchema.optional(),
  isActive: z.boolean().optional(),
})

export const listOperationalHolidaysQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  status: z.enum(['active', 'inactive', 'all']).default('all'),
})

export type CreateOperationalHolidayBody = z.infer<typeof createOperationalHolidayBodySchema>
export type UpdateOperationalHolidayBody = z.infer<typeof updateOperationalHolidayBodySchema>
export type ListOperationalHolidaysQuery = z.infer<typeof listOperationalHolidaysQuerySchema>
